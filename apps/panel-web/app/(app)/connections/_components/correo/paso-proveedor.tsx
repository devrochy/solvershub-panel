import type { RefObject } from "react";
import { ChevronRight, Mail } from "lucide-react";

import { Skeleton } from "@/components/ui/skeleton";
import { esProveedorLibre, type ProveedorCorreo } from "@/lib/conexion-correo";
import { cn } from "@/lib/utils";

/** Paso 1: tarjetas con los proveedores del catálogo y «Otro». Elegir uno avanza a su guía. */
export function PasoProveedor({
  encabezado,
  proveedores,
  elegido,
  onElegir,
}: {
  encabezado: RefObject<HTMLHeadingElement | null>;
  proveedores: ProveedorCorreo[] | null;
  elegido: string | null;
  onElegir: (p: ProveedorCorreo) => void;
}) {
  return (
    <section aria-labelledby="correo-paso-proveedor" className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h3
          id="correo-paso-proveedor"
          ref={encabezado}
          tabIndex={-1}
          className="font-display text-base font-semibold text-headline outline-none focus-visible:outline-none"
        >
          ¿Con qué correo vas a enviar?
        </h3>
        <p className="text-sm text-body">
          Elige donde tienes el correo de tu negocio. Tus clientes recibirán las confirmaciones de sus citas desde esa dirección.
        </p>
      </div>
      {!proveedores ? (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2" aria-hidden>
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-16 w-full" />
          ))}
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {proveedores.map((p) => (
            <li key={p.id} className="flex">
              <button
                type="button"
                onClick={() => onElegir(p)}
                aria-current={elegido === p.id ? "true" : undefined}
                className={cn(
                  "flex min-h-16 w-full items-center justify-between gap-3 rounded-lg border bg-surface px-3 py-2.5 text-left transition-colors hover:border-focus/50 hover:bg-focus/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus motion-reduce:transition-none",
                  elegido === p.id ? "border-focus bg-focus/10" : "border-control-border",
                )}
              >
                <span className="flex min-w-0 items-center gap-3">
                  <Mail className="h-5 w-5 shrink-0 text-text-soft" aria-hidden />
                  <span className="flex min-w-0 flex-col">
                    <span className="text-sm font-medium text-headline">{p.nombre}</span>
                    <span className="truncate text-xs text-text-soft">
                      {esProveedorLibre(p) ? "Tu hosting u otro servidor de correo" : p.host}
                    </span>
                  </span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-text-soft" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
