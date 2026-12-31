"use client";

import { ChevronRight } from "lucide-react";
import { useId, useState, type ReactNode } from "react";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

/** Una habilidad que se despliega para ver sus acciones. Con `forzarAbierta` (hay un error adentro) no se cierra. */
export function TarjetaDesplegable({
  titulo,
  descripcion,
  etiqueta,
  forzarAbierta = false,
  children,
}: {
  titulo: string;
  descripcion?: string;
  etiqueta?: string;
  forzarAbierta?: boolean;
  children: ReactNode;
}) {
  const id = useId();
  const [elegida, setElegida] = useState(false);
  const abierta = elegida || forzarAbierta;
  return (
    <li className="rounded-lg border border-border-soft bg-surface">
      <button
        type="button"
        className="flex w-full items-start gap-2 rounded-lg p-4 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        aria-expanded={abierta}
        aria-controls={`${id}-cuerpo`}
        onClick={() => setElegida(!abierta)}
      >
        <ChevronRight
          aria-hidden
          className={cn(
            "mt-0.5 h-4 w-4 shrink-0 text-text-soft transition-transform duration-150 ease-out motion-reduce:transition-none",
            abierta && "rotate-90",
          )}
        />
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span id={`${id}-titulo`} className="font-medium text-headline">
            {titulo}
          </span>
          {descripcion && <span className="text-sm text-text-soft">{descripcion}</span>}
        </span>
        {etiqueta && <Badge>{etiqueta}</Badge>}
      </button>
      <div id={`${id}-cuerpo`} role="region" aria-labelledby={`${id}-titulo`} hidden={!abierta}>
        {abierta && <div className="flex flex-col gap-4 border-t border-border-soft p-4">{children}</div>}
      </div>
    </li>
  );
}
