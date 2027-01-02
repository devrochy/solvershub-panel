"use client";

import { useRef } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";

import { useEsMac } from "@/components/shell/use-es-mac";
import { Kbd } from "@/components/ui/kbd";
import { Switch } from "@/components/ui/switch";
import { ATAJOS_IR } from "@/lib/shell/paleta";
import { cn } from "@/lib/utils";
import { fondoModal, posicionDialogo } from "@/components/ui/capa-modal";
import { t } from "@/lib/i18n";

/**
 * Ayuda de atajos (`?`, HU-DS-05). Incluye el interruptor de los atajos de una tecla
 * (WCAG 2.1.4), que también está en Configuración → Accesibilidad y en la paleta.
 */
export function AyudaDeAtajos({
  abierta,
  onAbiertaChange,
  atajosActivos,
  onAtajosChange,
}: {
  abierta: boolean;
  onAbiertaChange: (abierta: boolean) => void;
  atajosActivos: boolean;
  onAtajosChange: (activos: boolean) => void;
}) {
  const esMac = useEsMac();
  const retornoDeFoco = useRef<HTMLElement | null>(null);
  const mod = esMac ? "⌘" : "Ctrl";

  const siempre: { teclas: string[]; accion: string }[] = [
    { teclas: [mod, "K"], accion: t("Open the command palette") },
    { teclas: ["Esc"], accion: t("Close the palette, a dialog, or the menu") },
  ];
  const deUnaTecla: { teclas: string[]; accion: string }[] = [
    { teclas: ["/"], accion: t("Go to the page's search box or filter") },
    { teclas: ["["], accion: t("Collapse or expand the menu") },
    ...ATAJOS_IR.map((a) => ({ teclas: ["g", a.tecla], accion: t("Go to {label}", { label: a.label }) })),
    { teclas: ["?"], accion: t("View this help") },
  ];

  return (
    <DialogPrimitive.Root open={abierta} onOpenChange={onAbiertaChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className={fondoModal} />
        <DialogPrimitive.Content
          onOpenAutoFocus={() => {
            const activo = document.activeElement;
            retornoDeFoco.current = activo instanceof HTMLElement ? activo : null;
          }}
          onCloseAutoFocus={(event) => {
            if (retornoDeFoco.current?.isConnected) {
              event.preventDefault();
              retornoDeFoco.current.focus();
            }
          }}
          className={cn(
            posicionDialogo,
            "max-w-lg",
            "overflow-y-auto rounded-lg border border-border bg-surface p-6 shadow-elev-3 focus:outline-none",
          )}
        >
          <div className="mb-4 flex items-start justify-between gap-4">
            <div>
              <DialogPrimitive.Title className="font-display text-lg font-semibold text-headline">
                {t("Keyboard shortcuts")}
              </DialogPrimitive.Title>
              <DialogPrimitive.Description className="mt-1 text-sh-dense text-body">
                {t("Each section also has its own help, in the button next to the title.")}
              </DialogPrimitive.Description>
            </div>
            <DialogPrimitive.Close
              aria-label={t("Close")}
              className="rounded-md p-1 text-text-soft transition-colors hover:bg-hover hover:text-headline"
            >
              <X className="h-4 w-4" aria-hidden />
            </DialogPrimitive.Close>
          </div>

          <ListaDeAtajos titulo={t("Always available")} atajos={siempre} />

          <div className="mt-5 flex items-center justify-between gap-4 border-t border-border-soft pt-4">
            <label htmlFor="atajos-una-tecla" className="text-sh-dense font-medium text-headline">
              {t("Single-key shortcuts")}
            </label>
            <Switch id="atajos-una-tecla" checked={atajosActivos} onCheckedChange={onAtajosChange} />
          </div>
          <p className="mt-1 text-sh-caption text-text-soft">
            {t("Turn them off if you use a screen reader or voice dictation and they trigger by accident. {mod} K still works.", { mod })}
          </p>
          <ListaDeAtajos atajos={deUnaTecla} className="mt-3" />
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

function ListaDeAtajos({
  titulo,
  atajos,
  className,
}: {
  titulo?: string;
  atajos: { teclas: string[]; accion: string }[];
  className?: string;
}) {
  return (
    <section className={className}>
      {titulo && <h3 className="mb-2 text-sh-dense font-medium text-headline">{titulo}</h3>}
      <dl className="flex flex-col">
        {atajos.map((a) => (
          <div key={a.accion} className="flex items-center justify-between gap-4 py-1.5">
            <dt className="text-sh-dense text-body">{a.accion}</dt>
            <dd>
              <Kbd keys={a.teclas} />
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
