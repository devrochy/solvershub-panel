import type { Order } from "@/lib/api/types";
import { pedidoCerrado } from "@/lib/pago-por-resolver";
import { diaEnZona } from "@/lib/fechas";
import { HORA, cuandoFue, estadoDePedido, otrosCambios, type CambioDeEstado, type Etiqueta } from "@/lib/ventas";
import { t } from "@/lib/i18n";

/** Pedidos contra entrega de la tienda que esperan al negocio (HU-TDA-13, ADR-0235 §7). El servidor decide cuáles son. */
export type PedidoPorConfirmar = Pick<
  Order,
  "status" | "origin" | "payment_status" | "awaiting_confirmation" | "can_reopen_and_confirm" | "expires_at" | "confirmed_at"
>;

export function esperaConfirmacion(p: PedidoPorConfirmar): boolean {
  return Boolean(p.awaiting_confirmation || p.can_reopen_and_confirm);
}

/** «Por confirmar» antes que «Por despachar»: todavía no se puede enviar. */
export function etiquetaDelPedido(p: Pick<Order, "status" | "awaiting_confirmation">): Etiqueta {
  return p.awaiting_confirmation ? { label: t("To confirm"), tono: "warning" } : estadoDePedido(p.status);
}

/** Por qué se le pide algo al negocio y hasta cuándo puede. */
export function explicacionDeConfirmar(p: PedidoPorConfirmar, ahora: Date = new Date()): string {
  if (p.can_reopen_and_confirm) {
    return t("This order expired before you confirmed it and its products went back to stock. If there are still units, you can recover it.");
  }
  const vence = p.expires_at ? new Date(p.expires_at) : null;
  if (vence && vence <= ahora) return t("The time to confirm it has passed and it's about to expire. If you're going to fulfill it, confirm it now.");
  const plazo = vence ? ` ${t("You have until {hasta}; after that it expires and its products go back to stock.", { hasta: hasta(vence, ahora) })}` : "";
  return t("It came from your store and is paid on delivery. Confirm it if you're going to ship it.{plazo}", { plazo });
}

function hasta(vence: Date, ahora: Date): string {
  const dias = Math.round((diaEnZona(vence).getTime() - diaEnZona(ahora).getTime()) / 86_400_000);
  const hora = HORA.format(vence);
  if (dias === 0) return t("today at {hora}", { hora });
  if (dias === 1) return t("tomorrow at {hora}", { hora });
  return t("on {cuandoFue} at {hora}", { cuandoFue: cuandoFue(vence, ahora), hora });
}

/** Un pedido de la tienda sale cuando está pagado o confirmado; los de los demás orígenes, cuando el negocio quiera. */
export function sePuedeDespachar(p: PedidoPorConfirmar): boolean {
  return p.origin !== "tienda" || p.payment_status === "pagado" || Boolean(p.confirmed_at);
}

/** Los cambios de «Más acciones»: lo que el servidor rechazaría no se ofrece. La tienda tiene una tabla cerrada. */
export function cambiosDelPedido(p: PedidoPorConfirmar): CambioDeEstado[] {
  const todos = otrosCambios(p.status);
  if (p.origin !== "tienda") {
    return todos.filter((c) => {
      // Solo se cierra uno sin entregar: lo entregado se devuelve (HU-MOS-03).
      if (pedidoCerrado(c.estado)) return p.status === "abierto" || p.status === "despachado";
      // Con el pago devuelto no se reabre: el servidor pide un pedido nuevo.
      return !pedidoCerrado(p.status) || p.payment_status !== "devuelto";
    });
  }
  const permitidos: Record<string, string[]> = {
    // Sin confirmar no se cancela desde aquí: se rechaza con su motivo.
    abierto: p.awaiting_confirmation ? [] : sePuedeDespachar(p) ? ["entregado", "cancelado"] : ["cancelado"],
    despachado: ["cancelado"],
    cancelado: p.payment_status === "devuelto" ? [] : ["abierto"],
    expirado: p.payment_status === "devuelto" || p.can_reopen_and_confirm ? [] : ["abierto"],
  };
  return todos.filter((c) => permitidos[p.status]?.includes(c.estado));
}
