"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { LeadEditable } from "@/lib/api/types";
import {
  cuerpoDeSeguimiento,
  ESTADO_DE_SEGUIMIENTO,
  esHoraDelNegocio,
  seguimientoDeExtras,
  textoDeHoraDelNegocio,
} from "@/lib/seguimiento";
import { useAction } from "@/lib/use-action";
import { t } from "@/lib/i18n";

export const CLAVE_NOTA = "seguimiento_nota";
export const CLAVE_FECHA = "seguimiento_en";
// El provider del lead es del core desde ADR-0193 (antes `pack_commerce`, que el backend sigue aceptando como alias).
const PLUGIN = "leads";

/** ¿Estos campos editables son los del seguimiento? Se muestran en su propia tarjeta, no en el formulario genérico. */
export function esCampoDeSeguimiento(clave: string): boolean {
  return clave === CLAVE_NOTA || clave === CLAVE_FECHA;
}

/**
 * Próxima acción del lead y cuándo (HU-CRM-21): se programa, se mueve, se quita o se marca como hecho
 * (y se programa el siguiente en el mismo gesto). La hora es la del negocio, no la del navegador.
 * Sin permiso de escritura solo se ve.
 */
export function SeguimientoDelLead({
  leadId,
  editables,
  extras,
  tieneLead,
  puedeEditar,
}: {
  leadId: string;
  editables: LeadEditable[];
  extras: Record<string, unknown>;
  /** El cliente ya tiene lead de venta; si no, programar el seguimiento le crea uno. */
  tieneLead: boolean;
  puedeEditar: boolean;
}) {
  const router = useRouter();
  const nota = editables.find((e) => e.key === CLAVE_NOTA);
  const fecha = editables.find((e) => e.key === CLAVE_FECHA);
  const guardar = useAction();
  const hecho = useAction();
  const [modo, setModo] = useState<"ver" | "editar" | "hecho">("ver");
  const [textoNota, setTextoNota] = useState(nota?.value ?? "");
  const [textoFecha, setTextoFecha] = useState(fecha?.value ?? "");
  const [siguienteNota, setSiguienteNota] = useState("");
  const [siguienteFecha, setSiguienteFecha] = useState("");
  const [errores, setErrores] = useState<Record<string, string>>({});

  if (!nota || !fecha) return null;

  const seg = seguimientoDeExtras(extras);
  const estado = seg?.estado ? ESTADO_DE_SEGUIMIENTO[seg.estado] : null;
  const maximoNota = nota.max_length;

  function abrirEdicion() {
    setTextoNota(nota?.value ?? "");
    setTextoFecha(fecha?.value ?? "");
    setErrores({});
    setModo("editar");
  }

  async function enviarCambio(cuerpo: Record<string, string>, exito: string) {
    setErrores({});
    const ok = await guardar.run(async () => {
      const res = await fetch(`/api/leads/${leadId}/pack/${PLUGIN}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ valores: cuerpo }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string; fields?: Record<string, string> };
      if (json.fields) setErrores(json.fields);
      return { ok: res.ok, status: res.status, error: json.error, success: exito };
    });
    if (ok) {
      setModo("ver");
      router.refresh();
    }
  }

  function onGuardar(e: React.FormEvent) {
    e.preventDefault();
    const faltantes: Record<string, string> = {};
    if (!esHoraDelNegocio(textoFecha)) faltantes[CLAVE_FECHA] = t("Choose the date and time of the follow-up.");
    if (Object.keys(faltantes).length > 0) {
      setErrores(faltantes);
      return;
    }
    void enviarCambio(cuerpoDeSeguimiento(textoNota, textoFecha), t("Follow-up saved."));
  }

  async function onHecho(e: React.FormEvent) {
    e.preventDefault();
    if (siguienteFecha && !esHoraDelNegocio(siguienteFecha)) {
      setErrores({ [CLAVE_FECHA]: t("Choose the date and time of the next follow-up.") });
      return;
    }
    setErrores({});
    const ok = await hecho.run(async () => {
      const res = await fetch(`/api/leads/${leadId}/follow-up/done`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(siguienteFecha ? { siguiente_en: siguienteFecha, siguiente_nota: siguienteNota } : {}),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string; fields?: Record<string, string> };
      if (json.fields) setErrores(json.fields);
      return {
        ok: res.ok,
        status: res.status,
        error: json.error,
        success: siguienteFecha ? t("Done. The next one is scheduled.") : t("Follow-up done."),
      };
    });
    if (ok) {
      setSiguienteNota("");
      setSiguienteFecha("");
      setModo("ver");
      router.refresh();
    }
  }

  return (
    <section aria-labelledby="seguimiento-del-lead" className="space-y-3">
      <h3 id="seguimiento-del-lead" className="text-sm font-semibold text-headline">
        {t("Next action")}
      </h3>

      {modo === "ver" && (
        <>
          {seg ? (
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                {estado && <Badge variant={estado.tono}>{estado.texto}</Badge>}
                <span className="text-sm text-body">{textoDeHoraDelNegocio(fecha.value ?? "")}</span>
              </div>
              {seg.nota && <p className="break-words text-sm text-headline">{seg.nota}</p>}
            </div>
          ) : (
            <p className="text-sm text-text-soft">
              {!tieneLead ? t("No follow-up scheduled. Scheduling one creates this customer's sales lead.") : t("No follow-up scheduled.")}
            </p>
          )}
          {puedeEditar && (
            <div className="flex flex-wrap gap-2">
              {seg ? (
                <>
                  <Button size="sm" onClick={() => setModo("hecho")}>
                    {t("Mark done")}
                  </Button>
                  <Button size="sm" variant="outline" onClick={abrirEdicion}>
                    {t("Change")}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    loading={guardar.pending}
                    onClick={() => void enviarCambio(cuerpoDeSeguimiento("", ""), t("Follow-up removed."))}
                  >
                    {t("Remove")}
                  </Button>
                </>
              ) : (
                <Button size="sm" variant="outline" onClick={abrirEdicion}>
                  {t("Schedule follow-up")}
                </Button>
              )}
            </div>
          )}
        </>
      )}

      {modo === "editar" && (
        <form onSubmit={onGuardar} className="space-y-3" noValidate>
          <Field label={t("What you're going to do")} htmlFor="seguimiento-nota" error={errores[CLAVE_NOTA]}>
            <Input
              id="seguimiento-nota"
              value={textoNota}
              onChange={(e) => setTextoNota(e.target.value)}
              maxLength={maximoNota}
              placeholder={t("Send quote")}
            />
          </Field>
          <Field
            label={t("When")}
            htmlFor="seguimiento-fecha"
            help={t("Business's local time.")}
            error={errores[CLAVE_FECHA]}
          >
            <Input
              id="seguimiento-fecha"
              type="datetime-local"
              value={textoFecha}
              onChange={(e) => setTextoFecha(e.target.value)}
            />
          </Field>
          <div className="flex justify-end gap-2">
            <Button type="button" size="sm" variant="ghost" onClick={() => setModo("ver")}>
              {t("Cancel")}
            </Button>
            <Button type="submit" size="sm" loading={guardar.pending}>
              {t("Save")}
            </Button>
          </div>
        </form>
      )}

      {modo === "hecho" && (
        <form onSubmit={(e) => void onHecho(e)} className="space-y-3" noValidate>
          <p className="text-sm text-body">
            {t("It stays in the customer's history. If you already know the next step, schedule it now.")}
          </p>
          <Field label={t("Next: what you're going to do (optional)")} htmlFor="seguimiento-siguiente-nota">
            <Input
              id="seguimiento-siguiente-nota"
              value={siguienteNota}
              onChange={(e) => setSiguienteNota(e.target.value)}
              maxLength={maximoNota}
            />
          </Field>
          <Field
            label={t("Next: when (optional)")}
            htmlFor="seguimiento-siguiente-fecha"
            help={t("Business's local time.")}
            error={errores[CLAVE_FECHA]}
          >
            <Input
              id="seguimiento-siguiente-fecha"
              type="datetime-local"
              value={siguienteFecha}
              onChange={(e) => setSiguienteFecha(e.target.value)}
            />
          </Field>
          <div className="flex justify-end gap-2">
            <Button type="button" size="sm" variant="ghost" onClick={() => setModo("ver")}>
              {t("Cancel")}
            </Button>
            <Button type="submit" size="sm" loading={hecho.pending}>
              {siguienteFecha ? t("Done, schedule next") : t("Mark done")}
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}
