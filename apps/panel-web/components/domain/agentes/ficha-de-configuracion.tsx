"use client";

import { Check, Download, Minus, TriangleAlert } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { formatFechaLarga } from "@/lib/format";
import {
  fichaComoMarkdown,
  nombreDeArchivoDeFicha,
  type EstadoDeLinea,
  type Ficha,
} from "@/lib/ficha-de-configuracion";
import { localized, t } from "@/lib/i18n";

/** Cuántos avisos se leen en la pestaña; el resto está en el resumen completo. */
const AVISOS_VISIBLES = 3;

const ICONO: Record<EstadoDeLinea, { Icono: typeof Check; clase: string; texto: string }> = localized(() => ({
  ok: { Icono: Check, clase: "text-status-success-fg", texto: t("Good") },
  atencion: { Icono: TriangleAlert, clase: "text-status-warning-fg", texto: t("Review") },
  info: { Icono: Minus, clase: "text-text-soft", texto: t("Not activated") },
}));

function descargar(ficha: Ficha) {
  const fecha = formatFechaLarga(new Date());
  const blob = new Blob([fichaComoMarkdown(ficha, fecha)], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nombreDeArchivoDeFicha(ficha.nombre);
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function Avisos({ avisos }: { avisos: string[] }) {
  return (
    <ul className="flex flex-col gap-1.5">
      {avisos.map((r) => (
        <li key={r} className="flex items-start gap-2 text-sm text-body">
          <TriangleAlert aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-status-warning-fg" />
          <span>{r}</span>
        </li>
      ))}
    </ul>
  );
}

/**
 * Cómo está configurado el agente (propuesta «Lo que sabe», fase 1). En la pestaña, lo mínimo: lo que no cuadra
 * (hasta 3 avisos) y una línea con dónde atiende y con qué cobra. El resumen completo y la descarga viven en un panel
 * lateral, para no repetir aquí lo que ya muestran los interruptores. Solo lectura: se calcula, no guarda nada.
 */
export function FichaDeConfiguracion({ ficha, puedeDescargar = false }: { ficha: Ficha; puedeDescargar?: boolean }) {
  const linea = [ficha.resumen.atiende, ficha.resumen.cobra].filter(Boolean).join(" · ");
  if (!linea && ficha.revisar.length === 0 && ficha.secciones.length === 0) return null;
  const visibles = ficha.revisar.slice(0, AVISOS_VISIBLES);
  const ocultos = ficha.revisar.length - visibles.length;
  return (
    <section aria-label={t("How {nombre} is set up", { nombre: ficha.nombre })} className="flex flex-col gap-3 rounded-lg border border-border-soft bg-surface p-4">
      {visibles.length > 0 && (
        <div className="flex flex-col gap-1.5" role="note" aria-label={t("To review")}>
          <Avisos avisos={visibles} />
          {ocultos > 0 && <p className="text-sm text-text-soft">{ocultos === 1 ? t("and 1 more in the full summary.") : t("and {ocultos} more in the full summary.", { ocultos })}</p>}
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <p className="min-w-0 text-sm text-text-soft">{linea || t("Settings summary")}</p>
        {ficha.secciones.length > 0 && (
          <Sheet>
            <SheetTrigger asChild>
              <Button type="button" variant="outline" size="sm">
                {t("View full summary")}
              </Button>
            </SheetTrigger>
            <SheetContent
              title={t("How {nombre} is set up", { nombre: ficha.nombre })}
              description={t("Calculated from the current settings. It may include changes your customers don't see yet.")}
              footer={
                // Solo el dueño del negocio descarga la ficha (decisión de la fase 3).
                puedeDescargar ? (
                  <Button type="button" variant="outline" size="sm" onClick={() => descargar(ficha)}>
                    <Download aria-hidden className="mr-2 h-4 w-4" />
                    {t("Download as .md")}
                  </Button>
                ) : undefined
              }
            >
              <div className="flex flex-col gap-5">
                {ficha.revisar.length > 0 && (
                  <section className="flex flex-col gap-2">
                    <h3 className="text-sm font-medium text-headline">{t("To review")}</h3>
                    <Avisos avisos={ficha.revisar} />
                  </section>
                )}
                {ficha.secciones.map((s) => (
                  <section key={s.id} className="flex flex-col gap-2">
                    <h3 className="text-sm font-medium text-headline">{s.titulo}</h3>
                    {s.nota && <p className="text-xs text-text-soft">{s.nota}</p>}
                    <ul className="flex flex-col gap-1.5">
                      {s.lineas.map((l) => {
                        const { Icono, clase, texto } = ICONO[l.estado];
                        return (
                          <li key={l.texto} className="flex items-start gap-2 text-sm text-body">
                            <Icono aria-hidden className={`mt-0.5 h-4 w-4 shrink-0 ${clase}`} />
                            <span>
                              <span className="sr-only">{texto}: </span>
                              {l.texto}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                ))}
              </div>
            </SheetContent>
          </Sheet>
        )}
      </div>
    </section>
  );
}
