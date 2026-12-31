import { localized, t } from "@/lib/i18n";

/**
 * Mensajes fallidos (/dlq, CFG-08): lo técnico de la bandeja en palabras del negocio.
 */

const QUE: Record<string, string> = localized(() => ({
  payment: t("Payment"),
  order: t("Order"),
  subscription: t("Subscription"),
  appointment: t("Appointment"),
  invoice: t("Invoice"),
}));

const PASO: Record<string, string> = localized(() => ({
  approved: t("approved"),
  declined: t("declined"),
  failed: t("failed||fallido"),
  created: t("created"),
  paid: t("paid"),
  cancelled: t("canceled"),
  canceled: t("canceled"),
  updated: t("updated"),
  paused: t("paused"),
  renewed: t("renewed"),
  charge_created: t("with a new charge"),
  confirmed: t("confirmed"),
}));

/** «payment.approved» → «Pago aprobado»; un aviso desconocido se muestra tal cual. */
export function avisoEnPalabras(topic: string): string {
  const [que, paso] = topic.split(".", 2);
  if (!QUE[que]) return topic;
  return paso && PASO[paso] ? `${QUE[que]} ${PASO[paso]}` : QUE[que];
}

/** Hora en que llegó un mensaje: los ids de la bandeja empiezan por los milisegundos («1731200000000-0»). */
export function llegadaDe(entryId: string): Date | null {
  const ms = Number(entryId.split("-")[0]);
  return Number.isFinite(ms) && ms > 1_000_000_000_000 ? new Date(ms) : null;
}
