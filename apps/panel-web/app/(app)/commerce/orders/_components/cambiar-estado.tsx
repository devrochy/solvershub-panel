"use client";

import { useState } from "react";

import { CancelarPedido } from "@/app/(app)/commerce/orders/_components/cancelar-pedido";
import { BotonConfirmar } from "@/app/(app)/commerce/orders/_components/confirmar-pedido";
import { Button } from "@/components/ui/button";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { MenuDeFila } from "@/components/domain/menu-de-fila";
import { useAction } from "@/lib/use-action";
import type { Order } from "@/lib/api/types";
import { cambiosDelPedido, esperaConfirmacion, sePuedeDespachar } from "@/lib/confirmar-pedido";
import { estadoDePedido, siguientePaso, type CambioDeEstado } from "@/lib/ventas";
import { t } from "@/lib/i18n";
import { useClaveDeIntento } from "@/lib/use-clave-de-intento";

/** Cambia el estado de un pedido. Cancelar va aparte: pide su motivo (`CancelarPedido`). */
export function useCambiarEstado(pedido: { id: string; public_order_number: string }) {
  const { run, pending } = useAction();

  async function cambiar(cambio: CambioDeEstado): Promise<boolean> {
    return run(async () => {
      const res = await fetch(`/api/pack/commerce/orders/${encodeURIComponent(pedido.id)}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: cambio.estado }),
      });
      if (!res.ok) {
        const json = (await res.json().catch(() => ({}))) as { error?: string };
        return { ok: false, status: res.status, error: json.error ?? t("Couldn't change the order status.") };
      }
      return { ok: true, success: `${pedido.public_order_number}: ${estadoDePedido(cambio.estado).label.toLowerCase()}.` };
    });
  }

  return { cambiar, pending };
}

/** El botón del siguiente paso («Marcar como despachado», o confirmarlo si es de la tienda); un pedido cerrado no lo tiene. */
export function BotonSiguientePaso({
  pedido,
  variant = "accent",
  className,
  puedeConfirmar = false,
}: {
  pedido: Order;
  variant?: "accent" | "outline";
  className?: string;
  /** Confirmar un pedido de la tienda es escribir en Comercio (HU-TDA-13). */
  puedeConfirmar?: boolean;
}) {
  const { cambiar, pending } = useCambiarEstado(pedido);
  const paso = siguientePaso(pedido.status);
  if (esperaConfirmacion(pedido)) {
    return puedeConfirmar ? <BotonConfirmar pedido={pedido} variant={variant} className={className} /> : null;
  }
  if (!paso || !sePuedeDespachar(pedido)) return null;
  return (
    <Button
      type="button"
      size={variant === "outline" ? "sm" : undefined}
      variant={variant}
      loading={pending}
      className={className}
      aria-label={variant === "outline" ? `${paso.label}: ${pedido.public_order_number}` : undefined}
      onClick={() => void cambiar(paso)}
    >
      {paso.label}
    </Button>
  );
}

/** Los demás cambios de estado del pedido, en «Más acciones». */
export function MasAccionesDePedido({ pedido, conFactura = false }: { pedido: Order; conFactura?: boolean }) {
  const { cambiar } = useCambiarEstado(pedido);
  const [cancelando, setCancelando] = useState(false);
  const clave = useClaveDeIntento();
  const cambios = cambiosDelPedido(pedido);
  if (cambios.length === 0) return null;
  return (
    <>
      <MenuDeFila etiqueta={t("More actions for order {public_order_number}", { public_order_number: pedido.public_order_number })}>
        {cambios.map((c) => (
          <DropdownMenuItem key={c.estado} tone={c.destructivo ? "danger" : "default"} onSelect={() => (c.destructivo ? setCancelando(true) : void cambiar(c))}>
            {c.label}
          </DropdownMenuItem>
        ))}
      </MenuDeFila>
      {cancelando && <CancelarPedido pedido={pedido} conFactura={conFactura} clave={clave} alCerrar={() => setCancelando(false)} />}
    </>
  );
}
