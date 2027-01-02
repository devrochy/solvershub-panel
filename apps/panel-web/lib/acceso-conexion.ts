import type { TipoDeFicha } from "@/lib/conexion-ficha";
import { localized, t } from "@/lib/i18n";

/**
 * Acceso restringido de una conexión (HU-PERS-04, ADR-0228): reglas puras. Sin JSX ni fetch.
 *
 * Un remitente que no está en la lista no recibe respuesta, así que la pestaña «Acceso» es la única pista del
 * dueño: modo, lista de contactos, código de vínculo y rechazos recientes.
 */

export type ModoDeAlta =
  /** WhatsApp oficial y Twilio: el dueño escribe el número; Meta o Twilio ya autentican al remitente. */
  | "numero"
  /** Telegram y QR: la persona envía un código (Telegram identifica por id y el QR a veces entrega un LID). */
  | "codigo"
  /** Chat web: su identidad es un `visitor_id` sin verificar, no se puede restringir. */
  | "ninguno";

export function modoDeAlta(tipo: TipoDeFicha): ModoDeAlta {
  switch (tipo) {
    case "whatsapp_meta":
    case "whatsapp_twilio":
      return "numero";
    case "whatsapp_waweb":
    case "telegram":
      return "codigo";
    default:
      return "ninguno";
  }
}

export function sePuedeRestringir(tipo: TipoDeFicha): boolean {
  return modoDeAlta(tipo) !== "ninguno";
}

export const AVISO_SIN_RESTRINGIR: Record<"webchat" | "otro", string> = localized(() => ({
  webchat:
    t("Web chat can't be restricted: whoever writes is an anonymous visitor and there's no way to verify who they are. To serve only known people, use WhatsApp or Telegram."),
  otro: t("This type of connection doesn't support restricted access."),
}));

export function avisoSinRestringir(tipo: TipoDeFicha): string {
  return tipo === "webchat" ? AVISO_SIN_RESTRINGIR.webchat : AVISO_SIN_RESTRINGIR.otro;
}

/** Cómo se explica el vínculo a la persona, según el canal (Telegram o QR). */
export function instruccionDeCodigo(tipo: TipoDeFicha): string {
  return tipo === "telegram"
    ? t("Ask the person to open the bot in Telegram and send it this code (or tap it with /start code).")
    : t("Ask the person to send this code on WhatsApp to the connected number.");
}

/** «Vence en 10 minutos». */
export function vencimientoLegible(segundos: number): string {
  const minutos = Math.max(1, Math.round(segundos / 60));
  return minutos === 1 ? t("Expires in {minutos} minute", { minutos }) : t("Expires in {minutos} minutes", { minutos });
}

const CELULAR_COLOMBIA = /^\+57(\d{3})(\d{3})(\d{4})$/;

/**
 * El identificador que guarda la lista, en palabras del dueño: un teléfono como «+57 300 123 4567», un LID de
 * WhatsApp (sin número) o un id de usuario de Telegram.
 */
export function identificadorLegible(canal: string, externalId: string): string {
  if (canal === "telegram") return `Telegram · id ${externalId}`;
  const sinPrefijo = externalId.replace(/^whatsapp:/, "");
  if (sinPrefijo.endsWith("@lid")) return t("WhatsApp account without a visible number");
  const partes = CELULAR_COLOMBIA.exec(sinPrefijo);
  return partes ? `+57 ${partes[1]} ${partes[2]} ${partes[3]}` : sinPrefijo;
}

const ERRORES: Record<string, string> = localized(() => ({
  contacto_duplicado: t("That number is already authorized on this connection."),
  numero_invalido: t("Enter the full number with the country code, for example +57 300 123 4567."),
  usar_codigo: t("On this connection the person is linked with a code: generate it and send it to them."),
  usar_numero: t("On this connection you authorize by entering the number, not with a code."),
  no_restringida: t("Restrict the connection's access first to generate a code."),
  no_restringible: t("This type of connection doesn't support restricted access."),
  personal_en_conexion_publica:
    t("This connection has a personal assistant: remove it from the connection before making it public."),
}));

/** El mensaje de la API traducido a algo que el dueño pueda actuar; cae al texto de la API. */
export function mensajeErrorAcceso(code: string | undefined, fallback: string): string {
  return (code && ERRORES[code]) || fallback;
}

export type ContactoDeAcceso = { id: string; canal: string; external_id: string; etiqueta?: string | null };

/** Una conexión restringida sin contactos no atiende a nadie (ADR-0228 §10): el panel lo dice en vez de dejarla muda. */
export function nadiePuedeEscribir(acceso: "publico" | "restringido", contactos: ContactoDeAcceso[]): boolean {
  return acceso === "restringido" && contactos.length === 0;
}

/**
 * Quién puede cambiar el acceso: el propietario del negocio y el master (la API responde 403 a los demás, ADR-0228 §7).
 * Los demás ven la pestaña pero sin acciones.
 */
export function puedeAdministrarAcceso(me: { role?: string | null; tenant?: { role?: string | null } | null }): boolean {
  return me.role === "master" || me.tenant?.role === "owner";
}
