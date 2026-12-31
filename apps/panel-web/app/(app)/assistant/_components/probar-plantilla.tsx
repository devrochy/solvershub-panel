"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { FlaskConical, TriangleAlert } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { FormFeedback } from "@/components/ui/form-feedback";
import { Select } from "@/components/ui/select";
import type { OpcionesPlantillaResumen } from "@/lib/api/types";
import { opcionesApi } from "@/lib/plantillas-opciones-cliente";
import { mensajeDeErrorPlayground } from "@/lib/playground-opciones";
import { t, tr } from "@/lib/i18n";

/**
 * «Probar plantilla con opciones» (SPEC-40, pista B2): elige una plantilla publicada del negocio y la manda al chat
 * de prueba, donde sus botones se tocan sin Meta. El aviso de abajo siempre se ve: tocar un botón ejecuta la tool
 * de verdad contra los datos del negocio.
 */
export function ProbarPlantilla({
  inicial,
  ocupado,
  onEnviar,
}: {
  /** Clave que llega desde el editor («Probar en el playground»): queda elegida, sin enviarse. */
  inicial?: string;
  ocupado: boolean;
  onEnviar: (clave: string, nombre: string) => void;
}) {
  const [publicadas, setPublicadas] = useState<OpcionesPlantillaResumen[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [elegida, setElegida] = useState(inicial ?? "");

  useEffect(() => {
    let activo = true;
    void opcionesApi.listar().then((res) => {
      if (!activo) return;
      if (!res.ok) {
        setError(mensajeDeErrorPlayground(res));
        return;
      }
      setError(null);
      setPublicadas(res.data.plantillas.filter((p) => p.estado === "published"));
    });
    return () => {
      activo = false;
    };
  }, []);

  const actual = publicadas?.find((p) => p.clave === elegida);
  const faltaLaDelEditor = publicadas !== null && inicial && !publicadas.some((p) => p.clave === inicial);

  return (
    <section aria-label={t("Test a template with options")} className="flex flex-col gap-3 rounded-lg border border-border-soft bg-surface p-4">
      <h2 className="font-display text-base font-semibold text-headline">{t("Test a template with options")}</h2>
      <p className="text-sm text-text-soft">
        {t("Send a published template to the chat and tap its buttons as a customer would, without going through Meta.")}
      </p>
      <p
        role="note"
        className="flex items-start gap-2 rounded-md border border-status-warning-border bg-status-warning-bg p-3 text-xs text-status-warning-fg"
      >
        <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        <span>
          {tr("When you tap a button, the action <0>actually runs</0> against this business's data (it can read or change appointments, customers, etc.). Use it on a business or agent with test data.", {}, [(dentro) => <strong>{dentro}</strong>])}
        </span>
      </p>
      {error ? (
        <FormFeedback error={error} />
      ) : publicadas === null ? (
        <p role="status" className="text-sm text-text-soft">
          {t("Loading templates…")}
        </p>
      ) : publicadas.length === 0 ? (
        <p className="text-sm text-text-soft">
          {tr("No published templates yet. Create and publish one in <0>Templates with options</0>.", {}, [(dentro) => <Link className="text-link underline" href="/option-templates">{dentro}</Link>])}
        </p>
      ) : (
        <>
          {faltaLaDelEditor && (
            <p role="status" className="text-sm text-status-warning-fg">
              {t("The template “{inicial}” isn't published: publish it in the editor to test it.", { inicial })}
            </p>
          )}
          <div className="flex flex-wrap items-end gap-3">
            <Field label={t("Template")} htmlFor="plantilla-con-opciones" className="min-w-56 flex-1">
              <Select id="plantilla-con-opciones" value={elegida} onChange={(e) => setElegida(e.target.value)}>
                <option value="">{t("Choose a published template…")}</option>
                {publicadas.map((p) => (
                  <option key={p.clave} value={p.clave}>
                    {p.nombre}
                  </option>
                ))}
              </Select>
            </Field>
            <Button type="button" variant="accent" disabled={!actual || ocupado} onClick={() => actual && onEnviar(actual.clave, actual.nombre)}>
              <FlaskConical className="h-4 w-4" aria-hidden />
              {t("Send to chat")}
            </Button>
          </div>
        </>
      )}
    </section>
  );
}
