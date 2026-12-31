"use client";

import type { ComponentProps, ReactNode } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";

import { useFocoDevuelto } from "@/lib/foco";
import { cn } from "@/lib/utils";
import { fondoModal, posicionPanelLateral } from "@/components/ui/capa-modal";
import { t } from "@/lib/i18n";

export const Sheet = DialogPrimitive.Root;
export const SheetTrigger = DialogPrimitive.Trigger;
export const SheetClose = DialogPrimitive.Close;

/**
 * Panel lateral para ver o editar un detalle sin salir de la lista. Mismo comportamiento
 * que el diálogo (foco atrapado, Escape, foco devuelto), pegado al borde derecho y a
 * pantalla completa en celular.
 */
export function SheetContent({
  title,
  description,
  children,
  footer,
  hero,
  antesDelTitulo,
  despuesDelTitulo,
  className,
  onOpenAutoFocus,
  onCloseAutoFocus,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  /** Contenido fijo entre el encabezado y el área desplazable (p. ej. avatar + pestañas). */
  hero?: ReactNode;
  /** En la franja del título: un avatar a la izquierda o una etiqueta a la derecha. */
  antesDelTitulo?: ReactNode;
  despuesDelTitulo?: ReactNode;
  className?: string;
  /** A dónde va el foco al abrir (por defecto, el primer control). */
  onOpenAutoFocus?: ComponentProps<typeof DialogPrimitive.Content>["onOpenAutoFocus"];
  /** Para mover el foco a otro lado al cerrar (`preventDefault`); si no, vuelve a quien abrió el panel, o al botón del menú si se abrió desde un ítem (`lib/foco.ts`). */
  onCloseAutoFocus?: ComponentProps<typeof DialogPrimitive.Content>["onCloseAutoFocus"];
}) {
  const foco = useFocoDevuelto(onOpenAutoFocus, onCloseAutoFocus);
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className={fondoModal} />
      <DialogPrimitive.Content
        onOpenAutoFocus={foco.onOpenAutoFocus}
        onCloseAutoFocus={foco.onCloseAutoFocus}
        className={cn(
          posicionPanelLateral,
          "flex w-full flex-col border-l border-border bg-surface shadow-elev-3 focus:outline-none sm:max-w-md",
          className,
        )}
      >
        <div className={cn("flex justify-between gap-4 border-b border-border-soft p-5", antesDelTitulo ? "items-center" : "items-start")}>
          {antesDelTitulo}
          <div className="min-w-0 flex-1">
            <DialogPrimitive.Title className="font-display text-sh-block text-headline">{title}</DialogPrimitive.Title>
            {description ? (
              <DialogPrimitive.Description className="mt-1 text-sm text-body">{description}</DialogPrimitive.Description>
            ) : (
              <DialogPrimitive.Description className="sr-only">{title}</DialogPrimitive.Description>
            )}
          </div>
          {despuesDelTitulo}
          <DialogPrimitive.Close
            aria-label={t("Close")}
            className="rounded-md p-3.5 text-text-soft transition-colors hover:bg-hover hover:text-headline sm:p-2"
          >
            <X className="h-4 w-4" aria-hidden />
          </DialogPrimitive.Close>
        </div>
        {hero ? <div className="shrink-0 px-5 pt-5">{hero}</div> : null}
        <div className="flex-1 overflow-y-auto p-5">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-border-soft p-4">{footer}</div>}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}
