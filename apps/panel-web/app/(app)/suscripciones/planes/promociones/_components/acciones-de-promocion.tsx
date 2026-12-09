"use client";

import { useState } from "react";
import { Pause, Pencil, Play, Receipt, Trash2 } from "lucide-react";

import { CanjesDePromocion } from "@/app/(app)/suscripciones/planes/promociones/_components/canjes-de-promocion";
import { MenuDeFila } from "@/components/domain/menu-de-fila";
import { useConfirm } from "@/components/ui/confirm";
import { DropdownMenuItem, DropdownMenuLinkItem } from "@/components/ui/dropdown-menu";
import type { PromocionOut } from "@/lib/api/types";
import {
  ACCION_DE_PROMOCION_EXITO,
  confirmacionDeAccionDePromocion,
  cuerpoDePromocionConEstado,
  type AccionDePromocion,
} from "@/lib/promociones";
import { useAction } from "@/lib/use-action";

/**
 * Pausar, activar y eliminar una promoción (HU-SUB-34). Pausar no borra nada: el código deja de aplicar
 * hasta que se active otra vez. Eliminar es el borrado lógico del servidor. Los canjes ya hechos conservan
 * su descuento, y la confirmación lo dice. Van en «Más acciones» con «Editar».
 */
export function AccionesDePromocion({ promocion, moneda = "COP", zona }: { promocion: PromocionOut; moneda?: string; zona?: string }) {
  const [verCanjes, setVerCanjes] = useState(false);
  const confirm = useConfirm();
  const { run, pending } = useAction();

  async function ejecutar(accion: AccionDePromocion) {
    if (!(await confirm(confirmacionDeAccionDePromocion(accion, promocion)))) return;
    await run(async () => {
      const ruta = `/api/pack/pack_subscriptions/promociones/${promocion.id}`;
      const res =
        accion === "eliminar"
          ? await fetch(ruta, { method: "DELETE" })
          : await fetch(ruta, {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(cuerpoDePromocionConEstado(promocion, accion === "activar")),
            });
      if (res.ok) return { ok: true, success: ACCION_DE_PROMOCION_EXITO[accion] };
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      return { ok: false, status: res.status, error: json.error ?? "No se pudo completar la acción." };
    });
  }

  return (
    <>
      <MenuDeFila etiqueta={`Más acciones de ${promocion.etiqueta}`}>
        <DropdownMenuLinkItem href={`/suscripciones/planes/promociones?promocion=${promocion.id}`} scroll={false}>
          <Pencil aria-hidden className="h-4 w-4 text-text-soft" />
          Editar
        </DropdownMenuLinkItem>
        <DropdownMenuItem icon={<Receipt aria-hidden />} onSelect={() => setVerCanjes(true)}>
          Ver canjes
        </DropdownMenuItem>
        <DropdownMenuItem
          icon={promocion.activa ? <Pause aria-hidden /> : <Play aria-hidden />}
          onSelect={() => void ejecutar(promocion.activa ? "pausar" : "activar")}
          disabled={pending}
        >
          {promocion.activa ? "Pausar" : "Activar"}
        </DropdownMenuItem>
        <DropdownMenuItem tone="danger" icon={<Trash2 aria-hidden />} onSelect={() => void ejecutar("eliminar")} disabled={pending}>
          Eliminar promoción
        </DropdownMenuItem>
      </MenuDeFila>
      {verCanjes && <CanjesDePromocion promocion={promocion} moneda={moneda} zona={zona} abierto onAbierto={setVerCanjes} />}
    </>
  );
}
