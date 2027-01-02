"use client";

import { useState } from "react";
import { AlertTriangle, FlaskConical } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/ui/data-table";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { InputNumero } from "@/components/ui/input-numero";
import { Progress } from "@/components/ui/progress";
import type { CanaryState } from "@/lib/api/types";
import {
  advertenciasDePrueba,
  estadoDePrueba,
  filasDeComparacion,
  motivoNoPublicar,
  muestraDePrueba,
  PORCENTAJE_MAX,
  PORCENTAJE_MIN,
  PORCENTAJE_SUGERIDO,
  textoPorcentaje,
  textoSenalDura,
} from "@/lib/canary";
import { useFormato } from "@/components/shell/formato";
import { useAction } from "@/lib/use-action";
import { mensajeDeError } from "@/lib/versiones";
import { t } from "@/lib/i18n";

type Respuesta = { error?: string; code?: string };

async function enviar(url: string, method: "POST" | "PATCH", body?: unknown) {
  const res = await fetch(url, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { ok: res.ok, status: res.status, json: (await res.json().catch(() => ({}))) as Respuesta };
}

const TONO_BADGE = { info: "info", success: "success", danger: "danger" } as const;

/**
 * La prueba en curso (HU-AOS-32): qué versión y a qué parte de los clientes, cuánto lleva la
 * muestra, la comparación con la versión actual y las acciones «Publicar para todos» y «Detener».
 */
export function PruebaConUnaParte({
  conexionId,
  prueba,
  puedeOperar,
}: {
  conexionId: string;
  prueba: CanaryState;
  puedeOperar: boolean;
}) {
  const { fechaHora } = useFormato();
  const confirm = useConfirm();
  const { run, pending } = useAction();
  const [cambiando, setCambiando] = useState(false);
  const estado = estadoDePrueba(prueba);
  const muestra = muestraDePrueba(prueba);
  const filas = filasDeComparacion(prueba);
  const advertencias = advertenciasDePrueba(prueba);
  const noPublicar = motivoNoPublicar(prueba);
  const senal = textoSenalDura(prueba);
  const numero = prueba.release_number;
  const base = `/api/connections/${conexionId}/canary`;

  const publicar = async () => {
    const ok = await confirm({
      title: t("Publish version {numero} for everyone?", { numero }),
      description:
        t("New conversations will use version {numero}. Ongoing ones keep the version they had until they end. If something goes wrong, you can go back to the previous one with one click.", { numero }),
      confirmLabel: t("Publish version {numero}", { numero }),
      destructive: false,
    });
    if (!ok) return;
    await run(async () => {
      const r = await enviar(`${base}/publicar`, "POST");
      return r.ok
        ? { ok: true, success: t("Version {numero} is published for everyone.", { numero }) }
        : { ok: false, status: r.status, error: mensajeDeError(r.json.code, r.json.error) };
    });
  };

  const detener = async () => {
    const ok = await confirm({
      title: t("Stop the test?"),
      description:
        t("Conversations served by version {numero} move to the current one from their next message. The version isn't deleted: you can test it again whenever you like.", { numero }),
      confirmLabel: t("Stop the test"),
    });
    if (!ok) return;
    await run(async () => {
      const r = await enviar(`${base}/detener`, "POST");
      return r.ok
        ? { ok: true, success: t("The test is stopped.") }
        : { ok: false, status: r.status, error: mensajeDeError(r.json.code, r.json.error) };
    });
  };

  return (
    <section
      aria-labelledby="prueba-titulo"
      className="flex flex-col gap-4 rounded-lg border border-status-info-border bg-surface p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="prueba-titulo" className="flex flex-wrap items-center gap-2 font-display text-base font-semibold text-headline">
          <FlaskConical aria-hidden className="h-4 w-4 text-status-info-fg" />
          {t("Version {numero} being tested with {percent}% of customers", { numero, percent: prueba.percent })}
          <Badge variant={TONO_BADGE[estado.tono]}>{estado.titulo}</Badge>
        </h3>
        <span className="text-xs text-text-soft">{t("Since {fechaHora}", { fechaHora: fechaHora(prueba.started_at) })}</span>
      </div>

      <p className="text-sm text-body">{estado.detalle}</p>

      <div className="flex flex-col gap-1.5">
        <Progress
          label={t("Test sample")}
          value={Math.min(muestra.conversaciones, muestra.umbralConversaciones)}
          max={muestra.umbralConversaciones}
          valueText={muestra.texto}
          size="sm"
        />
        <p className="text-xs text-text-soft">
          {prueba.base_release_number != null ? t("{texto} · compared with version {base_release_number}", { texto: muestra.texto, base_release_number: prueba.base_release_number }) : muestra.texto}
        </p>
      </div>

      <DataTable
        caption={t("Comparison between the current version and the version being tested")}
        columns={[
          { key: "metrica", header: t("Metric"), cell: (f) => <span className="text-body">{f.metrica}</span> },
          { key: "actual", header: t("Current||actual"), align: "right", cell: (f) => <span className="whitespace-nowrap tabular-nums text-body">{f.actual}</span> },
          { key: "nueva", header: t("In trial"), align: "right", cell: (f) => <span className="whitespace-nowrap tabular-nums text-body">{f.nueva}</span> },
          {
            key: "cambio",
            header: t("Change||cambio"),
            align: "right",
            cell: (f) => (
              <span className={f.peor ? "whitespace-nowrap tabular-nums text-status-danger-fg" : "whitespace-nowrap tabular-nums text-text-soft"}>
                {f.diferencia ?? "—"}
                {f.diferencia && f.peor && <span className="sr-only"> {`(${t("worse")})`}</span>}
              </span>
            ),
          },
        ]}
        rows={filas}
        getRowKey={(f) => f.metrica}
        emptyTitle={t("No data to compare yet")}
      />

      {senal && <p className="text-xs text-text-soft">{senal}</p>}

      {advertencias.length > 0 && (
        <ul className="flex flex-col gap-1">
          {advertencias.map((a) => (
            <li
              key={a}
              className="flex gap-2 rounded-md border border-status-warning-border bg-status-warning-bg px-3 py-2 text-sm text-body"
            >
              <AlertTriangle aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-status-warning-fg" />
              {t("{a} It doesn't block publishing.", { a })}
            </li>
          ))}
        </ul>
      )}

      {puedeOperar && (
        <div className="flex flex-col gap-2">
          {noPublicar && (
            <p className="text-sm text-body" role="status">
              {noPublicar}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2">
            {prueba.puede_publicar && (
              <Button variant="accent" onClick={publicar} disabled={pending}>
                {t("Publish for everyone")}
              </Button>
            )}
            <Button variant="outline" onClick={() => setCambiando(true)} disabled={pending}>
              {t("Change percentage")}
            </Button>
            <Button variant="ghost" onClick={detener} disabled={pending}>
              {t("Stop the test")}
            </Button>
          </div>
        </div>
      )}

      <DialogoPorcentaje
        key={cambiando ? "abierto" : "cerrado"}
        abierto={cambiando}
        onCerrar={() => setCambiando(false)}
        titulo={t("Change the test percentage")}
        inicial={prueba.percent}
        confirmar={t("Save percentage")}
        pending={pending}
        onConfirmar={async (percent) => {
          const ok = await run(async () => {
            const r = await enviar(base, "PATCH", { percent });
            return r.ok
              ? { ok: true, success: t("The test now serves {percent}% of new conversations.", { percent }) }
              : { ok: false, status: r.status, error: mensajeDeError(r.json.code, r.json.error) };
          });
          if (ok) setCambiando(false);
        }}
      />
    </section>
  );
}

/** Diálogo con el porcentaje de la prueba (1 a 50): para iniciarla y para cambiarlo. Quien lo usa
 * le cambia la `key` al abrirlo, para que empiece en `inicial`. */
export function DialogoPorcentaje({
  abierto,
  onCerrar,
  titulo,
  descripcion,
  inicial = PORCENTAJE_SUGERIDO,
  confirmar,
  pending,
  onConfirmar,
}: {
  abierto: boolean;
  onCerrar: () => void;
  titulo: string;
  descripcion?: string;
  inicial?: number;
  confirmar: string;
  pending: boolean;
  onConfirmar: (percent: number) => void;
}) {
  const [percent, setPercent] = useState(inicial);
  const [error, setError] = useState<string>();
  return (
    <Dialog
      open={abierto}
      onOpenChange={(o) => {
        if (!o) onCerrar();
      }}
    >
      <DialogContent title={titulo} description={descripcion}>
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (percent < PORCENTAJE_MIN || percent > PORCENTAJE_MAX) {
              setError(t("The percentage must be between 1 and 50."));
              return;
            }
            onConfirmar(percent);
          }}
        >
          <Field label={t("Percentage of new conversations")} htmlFor="porcentaje-prueba" help={textoPorcentaje(percent)} error={error}>
            <InputNumero
              id="porcentaje-prueba"
              value={percent}
              // Sin `min`/`max`: el campo los recorta en silencio y la prueba empezaba con otro porcentaje.
              onValueChange={(n) => {
                setPercent(n);
                setError(undefined);
              }}
              className="w-28"
            />
          </Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={onCerrar}>
              {t("Cancel")}
            </Button>
            <Button type="submit" variant="accent" disabled={pending}>
              {confirmar}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
