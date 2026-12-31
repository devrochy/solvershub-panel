import { localized, t } from "@/lib/i18n";

/**
 * Interruptor «Avisos por canal» por negocio (ADR-0178 D2, ADR-0108).
 *
 * La bandera `tenants.settings.avisos_por_canal` nace apagada en cada negocio y solo la fija el master
 * (`GET|PUT /admin/platform/tenants/{id}/avisos-por-canal`). Con ella encendida, los avisos por evento también salen
 * como texto por QR, chat web, Messenger e Instagram, con el texto que el dueño escribió en Plantillas por evento.
 * El cuerpo válido del BFF y las reglas de permiso son las del interruptor de opciones directas.
 */
export { UUID, cuerpoValido, esMasterDePlataforma, esReintentable } from "@/lib/opciones-directas-bandera";

export const TITULO = () => t("Per-channel notifications");
export const DESCRIPCION =
  () => t("Event notifications (charges, reminders, appointments) also go out as text through QR, web chat, Messenger and Instagram, using the text the business wrote for each channel. Off by default for every business.");

export const ESTADO = localized(() => ({ encendida: t("On||encendidos"), apagada: t("Off||apagados") } as const));

/** Qué se confirma al encender: qué envía, qué políticas siguen y cómo se apaga. */
export function confirmarEncender(negocio: string) {
  return {
    title: t("Turn on per-channel notifications for {negocio}?", { negocio }),
    description:
      t("This enables real sending, in this business, to end customers, of event notifications as text over QR, web chat, Messenger, and Instagram, when the business wrote a text for that channel. Over QR they only go out if the connection allows writing first and there's daily quota left; over Messenger and Instagram, only within 24 hours; payment notices don't go out over QR. Turn them on in a test business first. To turn them off, come back to this switch: it's immediate and there's nothing to clean up."),
    confirmLabel: t("Turn on"),
    destructive: false,
  };
}

/** Apagar es más liviano: avisa qué deja de pasar. */
export function confirmarApagar(negocio: string) {
  return {
    title: t("Turn off per-channel notifications for {negocio}?", { negocio }),
    description:
      t("Event notifications go out only through WhatsApp again, as always. The per-channel texts your business wrote are kept."),
    confirmLabel: t("Turn off"),
    destructive: false,
  };
}

export function avisoDeExito(habilitada: boolean, negocio: string): string {
  return habilitada ? t("Per-channel notifications turned on for {negocio}.", { negocio }) : t("Per-channel notifications turned off for {negocio}.", { negocio });
}

/** Mensaje de un error de la API para el master, sin lenguaje técnico. `0` = no hubo respuesta. */
export function mensajeDeError(status: number): string {
  if (status === 401) return t("Your session ended. Sign in again.");
  if (status === 403) return t("You don't have permission for this: only the platform admin can turn per-channel notifications on or off.");
  if (status === 404) return t("We couldn't find this business. It may have been deleted already: refresh the tenant list.");
  return t("Couldn't reach the server. Check your connection and try again.");
}
