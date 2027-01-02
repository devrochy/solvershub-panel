"use client";

import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";

import { Button } from "@/components/ui/button";
import { focoParaDevolver } from "@/lib/foco";
import { cn } from "@/lib/utils";
import { fondoModal, posicionDialogo } from "@/components/ui/capa-modal";
import { t } from "@/lib/i18n";

export interface ConfirmOptions {
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
}

type ConfirmFn = (options: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createContext<ConfirmFn | null>(null);

/**
 * Confirmación compartida (HU-04→UI-02): explica la consecuencia antes de una
 * acción irreversible y usa el tono peligro solo cuando `destructive`.
 * Radix atrapa el foco; al cerrar se devuelve a quien lo tenía; Escape cancela.
 */
export function useConfirm(): ConfirmFn {
  const confirm = useContext(ConfirmContext);
  if (!confirm) throw new Error("useConfirm requiere <ConfirmProvider>.");
  return confirm;
}

interface PendingConfirm {
  options: ConfirmOptions;
  resolve: (result: boolean) => void;
  // Quién tenía el foco al pedir la confirmación (o el botón del menú, si se pidió desde un ítem):
  // el diálogo se abre por código (sin `Trigger` de Radix), así que hay que devolvérselo a mano al cerrar.
  returnFocus: HTMLElement | null;
}

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<PendingConfirm | null>(null);

  const confirm = useCallback<ConfirmFn>((options) => {
    const returnFocus = focoParaDevolver();
    return new Promise<boolean>((resolve) => setPending({ options, resolve, returnFocus }));
  }, []);

  const [returnFocus, setReturnFocus] = useState<HTMLElement | null>(null);

  function cerrar(resultado: boolean) {
    if (!pending) return;
    setReturnFocus(pending.returnFocus);
    pending.resolve(resultado);
    setPending(null);
  }

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <DialogPrimitive.Root open={pending !== null} onOpenChange={(open) => !open && cerrar(false)}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className={fondoModal} />
          <DialogPrimitive.Content
            className={cn(
              posicionDialogo,
              "max-w-md",
              "rounded-lg border border-border bg-surface p-6 shadow-lg focus:outline-none",
              "transition-[opacity,transform] duration-150 ease-out motion-reduce:transition-none",
            )}
            role="alertdialog"
            onCloseAutoFocus={(event) => {
              // Devuelve el foco al botón que pidió la confirmación (si sigue en la página).
              if (returnFocus?.isConnected) {
                event.preventDefault();
                returnFocus.focus();
              }
            }}
          >
            <DialogPrimitive.Title className="font-display text-lg font-semibold text-headline">
              {pending?.options.title}
            </DialogPrimitive.Title>
            {pending?.options.description && (
              <DialogPrimitive.Description className="mt-2 text-sm leading-5 text-body">
                {pending.options.description}
              </DialogPrimitive.Description>
            )}
            <div className="mt-6 flex justify-end gap-2">
              <Button variant="ghost" onClick={() => cerrar(false)} type="button">
                {pending?.options.cancelLabel ?? t("Cancel")}
              </Button>
              <Button
                autoFocus
                variant={pending?.options.destructive === false ? "default" : "danger"}
                onClick={() => cerrar(true)}
                type="button"
              >
                {pending?.options.confirmLabel ?? t("Confirm")}
              </Button>
            </div>
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </ConfirmContext.Provider>
  );
}
