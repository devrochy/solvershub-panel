import type { components } from "@/lib/api/schema";
import { localized, t } from "@/lib/i18n";

/** Pagos que esperan la decisión de una persona (HU-TDA-06, ADR-0235 §7), en palabras del negocio. */

export type DecisionDePago = Extract<
  components["schemas"]["EstadoDePagoIn"]["accion"],
  "aceptar_pago" | "registrar_devolucion" | "no_llego"
>;
/** Lo que hace cada decisión, según el pedido: devolver el dinero de un pedido abierto también lo cancela. */
export function efectoDeLaDecision(d: DecisionDePago, p: PagoPorResolver): string {
  const cancela = d === "registrar_devolucion" && (p.status === "abierto" || p.status === "despachado");
  return cancela ? t("{efecto} The order is canceled.", { efecto: DECISIONES_DE_PAGO[d].efecto }) : DECISIONES_DE_PAGO[d].efecto;
}

export type PagoPorResolver = { status: string; payment_status: string; payment_method: string };

export const DECISIONES_DE_PAGO: Record<DecisionDePago, { label: string; efecto: string; ejemplo: string; hecho: string }> = localized(() => ({
  aceptar_pago: {
    label: t("Accept the payment"),
    efecto: t("The order is marked paid. If it was canceled or expired, it reopens so you can ship it."),
    ejemplo: t("For example: we do have the product and we'll deliver it."),
    hecho: t("Payment accepted."),
  },
  registrar_devolucion: {
    label: t("Record the refund"),
    efecto: t("First return the money through your payment gateway or bank. It's recorded here and can't be undone."),
    ejemplo: t("For example: refunded by the gateway, no units were left."),
    hecho: t("Refund recorded."),
  },
  no_llego: {
    label: t("The payment didn't arrive"),
    efecto: t("The payment is rejected."),
    ejemplo: t("For example: it doesn't show in the account."),
    hecho: t("The payment was marked as rejected."),
  },
}));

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
  const cierre = p.status === "expirado" ? t("expired") : t("canceled");
  if (p.payment_status === "pagado") return t("The customer paid and the order is {cierre}. If you refunded the money, record it here.", { cierre });
  if (pedidoCerrado(p.status)) return t("There's a payment to review and the order is {cierre}. Decide what to do with that money.", { cierre });
  return t("The payment needs your review. Compare it with the order total before accepting it.");
}
