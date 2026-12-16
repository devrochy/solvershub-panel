"use client";

import { Check, Download, Minus, TriangleAlert } from "lucide-react";

import { Button } from "@/components/ui/button";
import { formatFechaLarga } from "@/lib/format";
import {
  fichaComoMarkdown,
  nombreDeArchivoDeFicha,
  type EstadoDeLinea,
  type Ficha,
} from "@/lib/ficha-de-configuracion";

const ICONO: Record<EstadoDeLinea, { Icono: typeof Check; clase: string; texto: string }> = {
  ok: { Icono: Check, clase: "text-status-success-fg", texto: "Bien" },
  atencion: { Icono: TriangleAlert, clase: "text-status-warning-fg", texto: "Revisar" },
  info: { Icono: Minus, clase: "text-text-soft", texto: "Sin activar" },
};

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

/**
 * Resumen de cómo está configurado el agente (propuesta «Lo que sabe», fase 1). Solo lectura: se calcula desde el
 * estado y no guarda nada. Lo que no cuadra va arriba, una sola vez; el detalle, debajo.
 */
export function FichaDeConfiguracion({ ficha }: { ficha: Ficha }) {
  if (ficha.secciones.length === 0) return null;
  return (
    <details open className="group rounded-lg border border-border-soft bg-surface">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-lg p-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus [&::-webkit-details-marker]:hidden">
        <span className="flex flex-col gap-1">
          <span className="font-medium text-headline">Cómo está configurado {ficha.nombre}</span>
          <span className="text-sm text-text-soft">
            {ficha.revisar.length === 0
              ? "Todo concuerda."
              : ficha.revisar.length === 1
                ? "1 cosa para revisar."
                : `${ficha.revisar.length} cosas para revisar.`}
          </span>
        </span>
        <span className="text-sm text-link underline underline-offset-2 group-open:hidden">Ver</span>
        <span className="hidden text-sm text-link underline underline-offset-2 group-open:inline">Ocultar</span>
      </summary>
      <div className="flex flex-col gap-4 border-t border-border-soft p-4">
        {ficha.revisar.length > 0 && (
          <div className="flex flex-col gap-2" role="note" aria-label="Para revisar">
            <p className="text-sm font-medium text-headline">Para revisar</p>
            <ul className="flex flex-col gap-1.5">
              {ficha.revisar.map((r) => (
                <li key={r} className="flex items-start gap-2 text-sm text-body">
                  <TriangleAlert aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-status-warning-fg" />
                  <span>{r}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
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
        <div>
          <Button type="button" variant="outline" size="sm" onClick={() => descargar(ficha)}>
            <Download aria-hidden className="mr-2 h-4 w-4" />
            Descargar como .md
          </Button>
        </div>
      </div>
    </details>
  );
}
