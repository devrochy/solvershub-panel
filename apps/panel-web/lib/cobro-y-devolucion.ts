import type { components } from "@/lib/api/schema";
import type { Order, OrderDetail } from "@/lib/api/types";
import { esperaConfirmacion } from "@/lib/confirmar-pedido";
import { localized, t } from "@/lib/i18n";
import { pedidoCerrado } from "@/lib/pago-por-resolver";

/**
 * Cobrar un pedido a mano, cancelarlo y devolver productos (HU-MOS-02 y HU-MOS-03). El servidor calcula el cambio, el
 * valor devuelto y el inventario; aquí solo se decide qué se ofrece y qué falta por llenar.
 */

type Esquemas = components["schemas"];
export type MotivoDeCancelacion = NonNullable<Esquemas["CancelarPedidoIn"]["motivo"]>;
export type MotivoDeDevolucion = NonNullable<Esquemas["DevolucionIn"]["motivo"]>;
export type Devolucion = Esquemas["OrderReturnOut"];

export const MOTIVOS_DE_CANCELACION: Record<MotivoDeCancelacion, string> = localized(() => ({
  cliente_desistio: t("The customer changed their mind"),
  sin_stock: t("Out of stock||motivo-de-cancelacion"),
  error_captura: t("Entered by mistake"),
  otro: t("Another reason"),
}));

export const MOTIVOS_DE_DEVOLUCION: Record<MotivoDeDevolucion, string> = localized(() => ({
  producto_danado: t("Damaged product"),
  producto_equivocado: t("Wrong product"),
  cliente_desistio: t("The customer changed their mind"),
  otro: t("Another reason"),
}));

/** Un pago en revisión se resuelve aparte, y uno de la tienda sin confirmar todavía no se cobra. */
export function sePuedeCobrar(p: Order): boolean {
  return !pedidoCerrado(p.status) && (p.payment_status === "pendiente" || p.payment_status === "rechazado") && !esperaConfirmacion(p);
}

/** Uno entregado no se cancela: se devuelve. */
export function sePuedeCancelar(estado: string): boolean {
  return estado === "abierto" || estado === "despachado";
}

/** Se devuelve lo ya cobrado; la contraentrega se cobra al entregarla. */
export function sePuedeDevolver(p: OrderDetail): boolean {
  if (pedidoCerrado(p.status)) return false;
  const cobrado = p.payment_method === "efectivo_contraentrega" ? p.status === "entregado" : ["pagado", "devuelto"].includes(p.payment_status);
  return cobrado && p.line_items.some((l) => porDevolver(l) > 0);
}

export function porDevolver(l: { id?: string | null; quantity: number; returned_quantity?: number | null }): number {
  return l.id ? Math.max(0, l.quantity - (l.returned_quantity ?? 0)) : 0;
}

/** Lo que falta para registrar el pago; `null` si está listo. */
export function faltaParaCobrar(c: { metodo: string; referencia: string; recibido: number }, total: number): string | null {
  if (c.metodo === "efectivo") return c.recibido < total ? t("The amount received is less than the order total.") : null;
  return c.referencia.trim() ? null : t("Enter the payment reference.");
}

/** Cuerpo de `marcar_pagado`: el servidor rechaza una referencia en efectivo vacía o un valor recibido en los demás. */
export function cuerpoDelCobro(c: { metodo: string; referencia: string; recibido: number }) {
  return c.metodo === "efectivo"
    ? { accion: "marcar_pagado", metodo: c.metodo, recibido: String(c.recibido) }
    : { accion: "marcar_pagado", metodo: c.metodo, referencia: c.referencia.trim() };
}

/** Por qué se cerró. El servidor lo guarda en español: con un motivo del catálogo se arma en el idioma de la persona. */
export function motivoDelCierre(p: Pick<Order, "cancel_reason" | "status_reason">): string | null {
  const motivo = p.cancel_reason && p.cancel_reason !== "otro" ? MOTIVOS_DE_CANCELACION[p.cancel_reason as MotivoDeCancelacion] : undefined;
  if (!motivo) return p.status_reason ?? null;
  const corte = p.status_reason?.indexOf(": ") ?? -1;
  return corte < 0 ? motivo : `${motivo}: ${p.status_reason?.slice(corte + 2)}`;
}

/** Cómo quedó el inventario con una devolución; `null` si volvió todo. */
export function avisoDeInventario(d: Devolucion): string | null {
  if (d.items.some((i) => i.restocked === null)) {
    return t("We don't know how many of these units had left your stock. Adjust it by hand.");
  }
  const [devueltas, repuestas] = [d.items.reduce((s, i) => s + i.quantity, 0), d.items.reduce((s, i) => s + (i.restocked ?? 0), 0)];
  return repuestas < devueltas
    ? t("{repuestas} of {devueltas} units went back to stock: the rest had been sold without stock.", { repuestas, devueltas })
    : null;
}
