import type { components } from "@/lib/api/schema";
import { localized, t } from "@/lib/i18n";

/**
 * Comprobantes de transferencia del pedido (SPEC-48, HU-COM-22): lo que leyó la visión y por qué el
 * servidor lo dejó pagado, en revisión o rechazado, en palabras. Nada crudo a la vista.
 */

export type Comprobantes = components["schemas"]["ComprobantesOut"];
export type Comprobante = components["schemas"]["ComprobanteOut"];

export const RESULTADO: Record<Comprobante["status"], { label: string; tono: "success" | "info" | "danger" }> = localized(() => ({
  pagado: { label: t("Matches: payment confirmed"), tono: "success" },
  en_revision: { label: t("In review"), tono: "info" },
  rechazado: { label: t("Doesn't match"), tono: "danger" },
}));

const MOTIVOS: Record<string, string> = localized(() => ({
  monto_ilegible: t("The amount can't be read"),
  monto_menor: t("The amount is lower than the total"),
  monto_mayor: t("The amount is higher than the total"),
  transferencia_fallida: t("The receipt says the transfer failed"),
  estado_no_exitoso: t("It doesn't say the transfer went through"),
  cuenta_no_coincide: t("The account isn't one of yours"),
  sin_cuenta: t("The receiving account isn't visible"),
  fecha_anterior: t("The date is earlier than the order"),
  sin_fecha: t("The date isn't visible"),
  duplicado: t("This receipt was already used on another order"),
  lectura_dudosa: t("The photo is hard to read"),
  ilegible: t("Couldn't read the photo"),
  lectura_apagada: t("Automatic reading is off"),
  pedido_no_abierto: t("The order was already canceled or expired"),
  sin_cuota: t("There were no credits left to read the photo"),
  vision_no_disponible: t("Automatic reading isn't available"),
  vision_no_respondio: t("Automatic reading didn't respond"),
  muchas_fotos: t("Many photos arrived for this order: this one wasn't read"),
  pago_en_partes: t("It may be a payment in parts: check the other receipts"),
  otro_comprobante_en_duda: t("Another receipt for this order is in doubt and may be the same transfer"),
}));

export function motivosEnPalabras(match: Record<string, unknown>): string[] {
  const motivos = Array.isArray(match.motivos) ? match.motivos : [];
  const textos = motivos.filter((m): m is string => typeof m === "string").map((m) => MOTIVOS[m] ?? t("Other reason"));
  return [...new Set(textos)];
}

export type DatoLeido = { label: string; valor: string };

/** Lo que leyó la visión, con la cuenta solo en sus últimos 4 dígitos (así viene del servidor). */
export function datosLeidos(extraido: Record<string, unknown>, formatoMonto: (n: number) => string): DatoLeido[] {
  const datos: DatoLeido[] = [];
  const texto = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
  if (typeof extraido.monto === "number") datos.push({ label: t("Amount"), valor: formatoMonto(extraido.monto) });
  const fecha = texto(extraido.fecha);
  if (fecha) datos.push({ label: t("Date"), valor: fecha.replace("T", " ") });
  const estado = texto(extraido.estado);
  if (estado) datos.push({ label: t("Status"), valor: { exitoso: t("Successful"), pendiente: t("In progress||proceso"), rechazado: t("Failed||fallida") }[estado] ?? t("No data") });
  const banco = texto(extraido.banco);
  if (banco) datos.push({ label: t("Bank"), valor: banco });
  const cuenta = texto(extraido.cuenta_destino);
  if (cuenta) datos.push({ label: t("Account"), valor: t("ending in {cuenta}", { cuenta: cuenta.slice(-4) }) });
  const ref = texto(extraido.referencia);
  if (ref) datos.push({ label: t("Reference"), valor: ref });
  return datos;
}
