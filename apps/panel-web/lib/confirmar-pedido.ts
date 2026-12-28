import type { Order } from "@/lib/api/types";
import { pedidoCerrado } from "@/lib/pago-por-resolver";
import { cuandoFue, estadoDePedido, otrosCambios, type CambioDeEstado, type Etiqueta } from "@/lib/ventas";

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
  return p.awaiting_confirmation ? { label: "Por confirmar", tono: "warning" } : estadoDePedido(p.status);
}

/** Por qué se le pide algo al negocio y hasta cuándo puede. */
export function explicacionDeConfirmar(p: PedidoPorConfirmar, ahora: Date = new Date()): string {
  if (p.can_reopen_and_confirm) {
    return "Este pedido venció antes de que lo confirmaras y sus productos volvieron al inventario. Si todavía hay unidades, puedes recuperarlo.";
  }
  const vence = p.expires_at ? new Date(p.expires_at) : null;
  if (vence && vence <= ahora) return "El plazo para confirmarlo ya pasó y está por vencer. Si lo vas a atender, confírmalo ahora.";
  const plazo = vence ? ` Tienes hasta ${hasta(vence, ahora)}; después vence y sus productos vuelven al inventario.` : "";
  return `Llegó de tu tienda y se paga al entregar. Confírmalo si lo vas a despachar.${plazo}`;
}

function hasta(vence: Date, ahora: Date): string {
  const manana = new Date(ahora);
  manana.setDate(manana.getDate() + 1);
  const hora = cuandoFue(vence, vence).replace("Hoy, ", "");
  if (vence.toDateString() === ahora.toDateString()) return `hoy a las ${hora}`;
  if (vence.toDateString() === manana.toDateString()) return `mañana a las ${hora}`;
  return `el ${cuandoFue(vence, ahora)} a las ${hora}`;
}

/** Un pedido de la tienda sale cuando está pagado o confirmado; los de los demás orígenes, cuando el negocio quiera. */
export function sePuedeDespachar(p: PedidoPorConfirmar): boolean {
  return p.origin !== "tienda" || p.payment_status === "pagado" || Boolean(p.confirmed_at);
}

/** Los cambios de «Más acciones»: lo que el servidor rechazaría no se ofrece. La tienda tiene una tabla cerrada. */
export function cambiosDelPedido(p: PedidoPorConfirmar): CambioDeEstado[] {
  const todos = otrosCambios(p.status);
  if (p.origin !== "tienda") {
    // Con el pago devuelto no se reabre: el servidor pide un pedido nuevo.
    return pedidoCerrado(p.status) && p.payment_status === "devuelto" ? todos.filter((c) => pedidoCerrado(c.estado)) : todos;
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
