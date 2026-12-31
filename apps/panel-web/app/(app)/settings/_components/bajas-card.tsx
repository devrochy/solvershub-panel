"use client";

import { useState, type FormEvent } from "react";

import { AvisoSoloLectura, ControlesEditables } from "@/app/(app)/settings/_components/solo-lectura";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { ListaDeFrases } from "@/components/ui/lista-de-frases";
import type { BajasSettings, CatalogoConfig } from "@/lib/api/types";
import { ayudaDeOpcion, indexarCatalogo } from "@/lib/catalogo-config";
import { formatList } from "@/lib/format";
import { usePendientes } from "@/lib/frases-pendientes";
import { useAvisarCambios } from "@/lib/cambios-sin-guardar";
import { igualProfundo } from "@/lib/configuracion-secciones";
import { useAction } from "@/lib/use-action";
import { t } from "@/lib/i18n";

/**
 * Palabras con las que un cliente pide dejar de recibir mensajes (SPEC-37, HU-CFG-05). El
 * dueño las edita; vacío = se usan las de por defecto. Se guarda aparte de la identidad.
 */
export function BajasCard({
  bajas,
  catalogo,
  puedeEditar = true,
}: {
  bajas: BajasSettings;
  catalogo: CatalogoConfig | null;
  puedeEditar?: boolean;
}) {
  const opcion = indexarCatalogo(catalogo).get("palabras_de_baja");
  const [palabras, setPalabras] = useState(bajas.palabras);
  const [guardadas, setGuardadas] = useState(bajas.palabras);
  const [error, setError] = useState<string | undefined>();
  const { run, pending } = useAction();
  const pendientes = usePendientes();
  useAvisarCambios("bajas", !igualProfundo(palabras, guardadas));

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(undefined);
    // La palabra escrita y no agregada se suma antes de guardar; si no cabe, se avisa y no se guarda.
    const pendiente = pendientes.completar((id) => (id === "palabras_de_baja" ? palabras : undefined));
    if (pendiente.errores.palabras_de_baja) {
      setError(pendiente.errores.palabras_de_baja);
      return;
    }
    const completas = pendiente.listas.palabras_de_baja ?? palabras;
    setPalabras(completas);
    pendiente.limpiar();
    await run(async () => {
      const res = await fetch("/api/settings/bajas", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ palabras: completas }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string; fields?: Record<string, string> };
      if (!res.ok) {
        setError(json.fields?.palabras);
        return { ok: false, status: res.status, error: json.error ?? t("Couldn't save the opt-out words.") };
      }
      setGuardadas(completas);
      return { ok: true, success: t("Opt-out words saved.") };
    });
  }

  const porDefecto = bajas.por_defecto.length > 0 ? t("Default: {list}.", { list: formatList(bajas.por_defecto) }) : "";
  const ayuda = [opcion ? ayudaDeOpcion(opcion) : "", porDefecto].filter(Boolean).join(" ");

  return (
    <Card>
      <CardContent className="pt-5">
        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <div>
            <h3 className="text-sm font-semibold text-headline">{t("Opt out")}</h3>
            <p className="text-xs text-text-soft">
              {t("If a customer types one of these words, they stop receiving campaign messages.")}
            </p>
          </div>
          <ControlesEditables puedeEditar={puedeEditar} className="flex flex-col gap-4">
          <Field label={opcion?.etiqueta ?? t("Opt-out words")} htmlFor="palabras_de_baja" help={ayuda} error={error}>
            <ListaDeFrases
              id="palabras_de_baja"
              frases={palabras}
              onChange={setPalabras}
              placeholder={t("For example: baja")}
              agregarLabel={t("Add")}
              minLargo={2}
              max={50}
              onPendiente={pendientes.registrar("palabras_de_baja")}
              invalido={Boolean(error)}
              describedBy={error || ayuda ? "palabras_de_baja-mensaje" : undefined}
            />
          </Field>
          </ControlesEditables>
          {puedeEditar ? (
            <div>
              <Button type="submit" variant="accent" disabled={pending}>
                {pending ? t("Saving…") : t("Save opt-out words")}
              </Button>
            </div>
          ) : (
            <AvisoSoloLectura />
          )}
        </form>
      </CardContent>
    </Card>
  );
}
