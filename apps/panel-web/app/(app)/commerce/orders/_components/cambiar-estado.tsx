"use client";

import { BotonConfirmar } from "@/app/(app)/commerce/orders/_components/confirmar-pedido";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { MenuDeFila } from "@/components/domain/menu-de-fila";
import { useAction } from "@/lib/use-action";
import type { Order } from "@/lib/api/types";
import { cambiosDelPedido, esperaConfirmacion, sePuedeDespachar } from "@/lib/confirmar-pedido";
import { estadoDePedido, siguientePaso, type CambioDeEstado } from "@/lib/ventas";
import { t } from "@/lib/i18n";

/** Cambia el estado de un pedido; cancelar pide confirmación porque el cliente ya no lo recibirá. */
export function useCambiarEstado(pedido: { id: string; public_order_number: string }) {
  const { run, pending } = useAction();
  const confirmar = useConfirm();

  async function cambiar(cambio: CambioDeEstado): Promise<boolean> {
    if (cambio.destructivo) {
      const ok = await confirmar({
        title: t("Cancel order {public_order_number}?", { public_order_number: pedido.public_order_number }),
        description: t("The order is canceled and no longer counts as a sale. If the customer already paid, the refund is handled outside the panel."),
        confirmLabel: t("Cancel the order"),
        cancelLabel: t("No, keep it"),
        destructive: true,
      });
      if (!ok) return false;
    }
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
export function MasAccionesDePedido({ pedido }: { pedido: Order }) {
  const { cambiar } = useCambiarEstado(pedido);
  const cambios = cambiosDelPedido(pedido);
  if (cambios.length === 0) return null;
  return (
    <MenuDeFila etiqueta={t("More actions for order {public_order_number}", { public_order_number: pedido.public_order_number })}>
      {cambios.map((c) => (
        <DropdownMenuItem key={c.estado} tone={c.destructivo ? "danger" : "default"} onSelect={() => void cambiar(c)}>
          {c.label}
        </DropdownMenuItem>
      ))}
    </MenuDeFila>
  );
}
