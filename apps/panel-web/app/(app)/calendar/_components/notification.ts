import { localized, t } from "@/lib/i18n";

/**
 * Resultado real del aviso al cliente cuando el negocio mueve o cancela una cita
 * (HU-CAL-05). El backend lo devuelve en `notification`; `null` = no se avisó.
 */
export type ClientNotification = {
  email_sent: boolean;
  email_reason: string;
  whatsapp_sent: boolean;
} | null;

const EMAIL_REASONS: Record<string, string> = localized(() => ({
  no_connection: t("there's no active email connection"),
  sin_destinatarios: t("the appointment has no customer email"),
  invalid_recipient: t("the customer's email isn't valid"),
  sin_configuracion: t("the Schedule skill isn't set up"),
}));

function emailReason(reason: string): string {
  return EMAIL_REASONS[reason] ?? t("sending failed");
}

/** Texto para el negocio con lo que de verdad le llegó al cliente. */
export function describeNotification(done: string, notification: ClientNotification | undefined): string {
  if (!notification) return done;
  const { email_sent: email, whatsapp_sent: whatsapp } = notification;
  if (email && whatsapp) return t("{done} We notified the customer by email and WhatsApp.", { done });
  if (email) {
    return t("{done} We notified the customer by email; the WhatsApp didn't go out (the conversation is paused, closed, or doesn't exist).", { done });
  }
  if (whatsapp) {
    return t("{done} We notified the customer by WhatsApp; the email didn't go out because {emailReason}.", { done, emailReason: emailReason(notification.email_reason) });
  }
  return t("{done} We couldn't notify the customer: the email didn't go out because {emailReason}, and neither did the WhatsApp.", { done, emailReason: emailReason(notification.email_reason) });
}
