"use client";

import { useRef, useSyncExternalStore, type CSSProperties, type FocusEvent } from "react";
import Link from "next/link";
import { CircleAlert, CircleCheck, X } from "lucide-react";

import { cn } from "@/lib/utils";
import {
  dismiss,
  getToastsVisibles,
  pauseAutoDismiss,
  resumeAutoDismiss,
  subscribe,
  type ToastVisible,
} from "@/lib/toast-store";
import { t as texto } from "@/lib/i18n";

/**
 * Toasts del panel (HU-UI-02): éxito con `role="status"` (se cierra a los 5 s) y error con
 * `role="alert"` (a los 8 s). Aparecen arriba a la derecha, debajo de la barra superior, el más
 * nuevo arriba. Una barra muestra el tiempo que falta; hover o foco la pausan junto con el cierre.
 * Entran bajando un poco y salen con un fundido hacia la derecha mientras su hueco se cierra, para
 * que los demás suban sin saltos (CSS `sh-toast-*` en `globals.css`).
 */
export function Toaster() {
  const toasts = useSyncExternalStore(subscribe, getToastsVisibles, getToastsVisibles);

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-4 top-20 z-[60] flex flex-col sm:left-auto sm:right-6 sm:w-full sm:max-w-sm"
    >
      {toasts
        .slice()
        .reverse()
        .map((t) => (
          <ToastCard key={t.id} item={t} />
        ))}
    </div>
  );
}

function ToastCard({ item }: { item: ToastVisible }) {
  const esError = item.kind === "error";
  // El cierre se pausa mientras haya hover o foco dentro; se retoma cuando no queda ninguno.
  const hover = useRef(false);
  const foco = useRef(false);
  const actualizar = () => {
    if (hover.current || foco.current) pauseAutoDismiss(item.id);
    else resumeAutoDismiss(item.id);
  };
  const alSalirFoco = (e: FocusEvent<HTMLDivElement>) => {
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    foco.current = false;
    actualizar();
  };

  return (
    <div className="sh-toast" data-saliendo={item.saliendo ? "" : undefined}>
      {/* El espacio entre avisos va dentro de la fila que colapsa, para que también se cierre. */}
      <div className="min-h-0">
        <div className="pb-2">
          <div
            className={cn(
              "sh-toast-tarjeta pointer-events-auto relative flex items-start gap-3 overflow-hidden rounded-lg border bg-surface-raised p-3 pb-4 text-headline shadow-lg",
              esError ? "border-status-danger-border" : "border-status-success-border",
            )}
            onBlur={alSalirFoco}
            onFocus={() => {
              foco.current = true;
              actualizar();
            }}
            onMouseEnter={() => {
              hover.current = true;
              actualizar();
            }}
            onMouseLeave={() => {
              hover.current = false;
              actualizar();
            }}
            role={esError ? "alert" : "status"}
          >
            {esError ? (
              <CircleAlert aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-status-danger-fg" />
            ) : (
              <CircleCheck aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-status-success-fg" />
            )}
            <p className="flex-1 text-sm leading-5">
              {item.message}
              {item.enlace && (
                <>
                  {" "}
                  <Link href={item.enlace.href} className="font-medium text-link underline underline-offset-2" onClick={() => dismiss(item.id)}>
                    {item.enlace.label}
                  </Link>
                </>
              )}
            </p>
            <button
              aria-label={texto("Close notice")}
              className="rounded-md p-1 text-text-soft transition-colors hover:bg-hover hover:text-headline"
              onClick={() => dismiss(item.id)}
              type="button"
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
            {/* Tiempo que falta para el cierre: se vacía de derecha a izquierda. */}
            <div
              aria-hidden
              className={cn(
                "absolute inset-x-0 bottom-0 h-1",
                esError ? "bg-status-danger-bg" : "bg-status-success-bg",
              )}
            >
              <div
                className={cn("sh-toast-tiempo h-full", esError ? "bg-status-danger-fg" : "bg-status-success-fg")}
                data-testid="toast-tiempo"
                style={{ "--sh-toast-duracion": `${item.duracionMs}ms` } as CSSProperties}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
