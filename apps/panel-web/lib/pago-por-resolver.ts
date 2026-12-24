import type { components } from "@/lib/api/schema";

/** Pagos que esperan la decisión de una persona (HU-TDA-06, ADR-0235 §7), en palabras del negocio. */

export type DecisionDePago = Extract<
  components["schemas"]["EstadoDePagoIn"]["accion"],
  "aceptar_pago" | "registrar_devolucion" | "no_llego"
>;
/** Lo que hace cada decisión, según el pedido: devolver el dinero de un pedido abierto también lo cancela. */
export function efectoDeLaDecision(d: DecisionDePago, p: PagoPorResolver): string {
  const cancela = d === "registrar_devolucion" && (p.status === "abierto" || p.status === "despachado");
  return cancela ? `${DECISIONES_DE_PAGO[d].efecto} El pedido queda cancelado.` : DECISIONES_DE_PAGO[d].efecto;
}

export type PagoPorResolver = { status: string; payment_status: string; payment_method: string };

export const DECISIONES_DE_PAGO: Record<DecisionDePago, { label: string; efecto: string; ejemplo: string; hecho: string }> = {
  aceptar_pago: {
    label: "Aceptar el pago",
    efecto: "El pedido queda pagado. Si estaba cancelado o vencido, vuelve a quedar abierto para despacharlo.",
    ejemplo: "Por ejemplo: sí tenemos el producto y lo vamos a entregar.",
    hecho: "Pago aceptado.",
  },
  registrar_devolucion: {
    label: "Registrar la devolución",
    efecto: "Devuelve primero el dinero en tu pasarela o tu banco. Aquí queda registrado y no se puede deshacer.",
    ejemplo: "Por ejemplo: devuelto por la pasarela, no había unidades.",
    hecho: "Devolución registrada.",
  },
  no_llego: {
    label: "El pago no llegó",
    efecto: "El pago queda rechazado.",
    ejemplo: "Por ejemplo: no aparece en la cuenta.",
    hecho: "El pago quedó como rechazado.",
  },
};

export function pedidoCerrado(estado: string): boolean {
  return estado === "cancelado" || estado === "expirado";
}

/**
 * Qué se puede decidir. Una transferencia en revisión de un pedido abierto no entra: se confirma o se rechaza en su
 * comprobante.
 */
export function decisionesDePago(p: PagoPorResolver): DecisionDePago[] {
  const cerrado = pedidoCerrado(p.status);
  if (p.payment_status === "pagado" && cerrado) return ["registrar_devolucion"];
  if (p.payment_status !== "en_revision") return [];
  if (p.payment_method === "transferencia" && !cerrado) return [];
  return ["aceptar_pago", "registrar_devolucion", "no_llego"];
}

export function explicacionDelPago(p: PagoPorResolver): string {
  const cierre = p.status === "expirado" ? "vencido" : "cancelado";
  if (p.payment_status === "pagado") return `El cliente pagó y el pedido está ${cierre}. Si le devolviste el dinero, regístralo aquí.`;
  if (pedidoCerrado(p.status)) return `Hay un pago por revisar y el pedido está ${cierre}. Decide qué hacer con ese dinero.`;
  return "El pago necesita que lo revises. Compáralo con el total del pedido antes de aceptarlo.";
}
