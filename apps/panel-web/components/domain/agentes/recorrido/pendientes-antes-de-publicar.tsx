"use client";

import { AlertCircle } from "lucide-react";

import { BotonDeAjuste } from "@/components/domain/agentes/recorrido/panel-de-ajuste";
import type { PendienteDePublicar, PendientesDePublicar } from "@/lib/pendientes-antes-de-publicar";

/**
 * «Antes de publicar: N obligatorios · M opcionales» (HU-UX-34, parte 3): una línea plegada con el contador; al
 * tocarla se despliega la lista en «Obligatorio para publicar» y «Opcional», cada pendiente con su «Configurar».
 * Los obligatorios dejan abierta la lista. `onAbrir` abre el panel lateral del ajuste; lo que no tiene panel
 * (por ejemplo Productos o Conexiones) se abre en otra pestaña para no perder lo respondido.
 */
export function PendientesAntesDePublicar({
  pendientes,
  onAbrir,
}: {
  pendientes: PendientesDePublicar;
  onAbrir: (ajuste: NonNullable<PendienteDePublicar["ajuste"]>) => void;
}) {
  const { obligatorios, opcionales } = pendientes;
  if (obligatorios.length + opcionales.length === 0) return null;
  const obligatorio = obligatorios.length > 0;
  return (
    <details open={obligatorio} className="group rounded-md border border-border-soft bg-surface">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-3 text-sm font-medium text-headline [&::-webkit-details-marker]:hidden">
        <AlertCircle aria-hidden className={`h-4 w-4 shrink-0 ${obligatorio ? "text-status-danger-fg" : "text-status-warning-fg"}`} />
        Antes de publicar: {obligatorios.length} {obligatorios.length === 1 ? "obligatorio" : "obligatorios"} · {opcionales.length}{" "}
        {opcionales.length === 1 ? "opcional" : "opcionales"}
      </summary>
      <div className="flex flex-col gap-4 border-t border-border-soft p-3">
        <Grupo titulo="Obligatorio para publicar" items={obligatorios} onAbrir={onAbrir} />
        <Grupo titulo="Opcional" items={opcionales} onAbrir={onAbrir} />
      </div>
    </details>
  );
}

function Grupo({
  titulo,
  items,
  onAbrir,
}: {
  titulo: string;
  items: PendienteDePublicar[];
  onAbrir: (ajuste: NonNullable<PendienteDePublicar["ajuste"]>) => void;
}) {
  if (items.length === 0) return null;
  return (
    <section aria-label={titulo} className="flex flex-col gap-2">
      <h3 className="font-display text-sm font-semibold text-headline">{titulo}</h3>
      <ul className="flex flex-col gap-3">
        {items.map((p) => (
          <li key={p.id} className="flex flex-col gap-0.5 text-sm">
            <span className="text-headline">{p.titulo}</span>
            <span className="text-body">{p.descripcion}</span>
            {p.ajuste ? (
              <span className="w-fit">
                <BotonDeAjuste onClick={() => onAbrir(p.ajuste!)} ariaLabel={`Configurar: ${p.titulo}`}>
                  Configurar
                </BotonDeAjuste>
              </span>
            ) : (
              <a
                className="w-fit text-link underline underline-offset-2"
                href={p.href}
                target="_blank"
                rel="noreferrer"
                aria-label={`Configurar: ${p.titulo} (se abre en otra pestaña)`}
              >
                Configurar
              </a>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
