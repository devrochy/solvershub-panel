"use client";

import { useRef } from "react";
import { MessageCircle, Phone, Send, Trash2 } from "lucide-react";

import { MenuDeFila } from "@/components/domain/menu-de-fila";
import {
  DropdownMenuExternalLinkItem,
  DropdownMenuItem,
  DropdownMenuLinkItem,
} from "@/components/ui/dropdown-menu";
import { useConfirm } from "@/components/ui/confirm";
import { enlaceTelefono, enlaceWhatsApp } from "@/lib/clientes";
import type { LeadRow } from "@/lib/api/types";
import { useAction } from "@/lib/use-action";
import { EnviarPlantilla } from "@/app/(app)/leads/_components/enviar-plantilla";

/**
 * Acciones de una fila de Clientes en el menú de 3 puntos del panel. Los ítems llevan icono y texto;
 * la ficha se abre desde la fila, así que aquí no hay «Ver ficha».
 */
export function AccionesDeFila({
  lead,
  puedeEnviar,
  puedeEliminar = false,
}: {
  lead: LeadRow;
  puedeEnviar: boolean;
  /** Propietario o admin de plataforma; el servidor lo exige igual (ADR-0236 de agent-core). */
  puedeEliminar?: boolean;
}) {
  const nombre = lead.perfil.nombre_visible;
  const telefono = enlaceTelefono(lead.perfil);
  const whatsapp = enlaceWhatsApp(lead.perfil);
  const enviar = useRef<HTMLButtonElement>(null);
  const confirmar = useConfirm();
  const accion = useAction();

  async function eliminar() {
    const ok = await confirmar({
      title: `¿Eliminar a ${nombre}?`,
      description:
        "Sale de Clientes junto con su lead, sus conversaciones y sus escalaciones. Si vuelve a escribir, entra como un cliente nuevo.",
      confirmLabel: "Eliminar cliente",
      destructive: true,
    });
    if (!ok) return;
    await accion.run(async () => {
      const res = await fetch(`/api/leads/${lead.id}`, { method: "DELETE" });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      return {
        ok: res.ok,
        status: res.status,
        error: json.error ?? "No se pudo eliminar el cliente.",
        success: "Cliente eliminado.",
      };
    });
  }

  if (!telefono && !whatsapp && !puedeEnviar && !puedeEliminar) return <span className="text-text-soft">—</span>;

  return (
    <>
      <MenuDeFila etiqueta={`Más acciones de ${nombre}`}>
        {whatsapp && (
          <DropdownMenuExternalLinkItem
            href={whatsapp}
            avisoNuevaPestana="se abre en WhatsApp en una pestaña nueva"
          >
            <MessageCircle aria-hidden className="h-4 w-4" />
            Escribir por WhatsApp
          </DropdownMenuExternalLinkItem>
        )}
        {telefono && (
          <DropdownMenuLinkItem href={telefono}>
            <Phone aria-hidden className="h-4 w-4" />
            Llamar
          </DropdownMenuLinkItem>
        )}
        {puedeEnviar && (
          <DropdownMenuItem icon={<Send aria-hidden />} onSelect={() => enviar.current?.click()}>
            Enviar plantilla
          </DropdownMenuItem>
        )}
        {puedeEliminar && (
          <DropdownMenuItem
            icon={<Trash2 aria-hidden />}
            tone="danger"
            disabled={accion.pending}
            onSelect={() => void eliminar()}
          >
            Eliminar
          </DropdownMenuItem>
        )}
      </MenuDeFila>
      {puedeEnviar && (
        <EnviarPlantilla
          consulta=""
          cliente={{ id: lead.id, nombre }}
          trigger={
            <span aria-hidden className="sr-only">
              <button ref={enviar} type="button" tabIndex={-1} />
            </span>
          }
        />
      )}
    </>
  );
}
