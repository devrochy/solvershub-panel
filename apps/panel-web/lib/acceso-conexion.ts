import type { TipoDeFicha } from "@/lib/conexion-ficha";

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

export const AVISO_SIN_RESTRINGIR: Record<"webchat" | "otro", string> = {
  webchat:
    "El chat web no se puede restringir: quien escribe es un visitante anónimo y no hay forma de comprobar quién es. Para atender solo a personas conocidas usa WhatsApp o Telegram.",
  otro: "Este tipo de conexión no admite acceso restringido.",
};

export function avisoSinRestringir(tipo: TipoDeFicha): string {
  return tipo === "webchat" ? AVISO_SIN_RESTRINGIR.webchat : AVISO_SIN_RESTRINGIR.otro;
}

/** Cómo se explica el vínculo a la persona, según el canal (Telegram o QR). */
export function instruccionDeCodigo(tipo: TipoDeFicha): string {
  return tipo === "telegram"
    ? "Pídele a la persona que abra el bot en Telegram y le envíe este código (o lo toque con /start código)."
    : "Pídele a la persona que le envíe este código por WhatsApp al número conectado.";
}

/** «Vence en 10 minutos». */
export function vencimientoLegible(segundos: number): string {
  const minutos = Math.max(1, Math.round(segundos / 60));
  return `Vence en ${minutos} ${minutos === 1 ? "minuto" : "minutos"}`;
}

const CELULAR_COLOMBIA = /^\+57(\d{3})(\d{3})(\d{4})$/;

/**
 * El identificador que guarda la lista, en palabras del dueño: un teléfono como «+57 300 123 4567», un LID de
 * WhatsApp (sin número) o un id de usuario de Telegram.
 */
export function identificadorLegible(canal: string, externalId: string): string {
  if (canal === "telegram") return `Telegram · id ${externalId}`;
  const sinPrefijo = externalId.replace(/^whatsapp:/, "");
  if (sinPrefijo.endsWith("@lid")) return "Cuenta de WhatsApp sin número visible";
  const partes = CELULAR_COLOMBIA.exec(sinPrefijo);
  return partes ? `+57 ${partes[1]} ${partes[2]} ${partes[3]}` : sinPrefijo;
}

const ERRORES: Record<string, string> = {
  contacto_duplicado: "Ese número ya está autorizado en esta conexión.",
  numero_invalido: "Escribe el número completo con el indicativo del país, por ejemplo +57 300 123 4567.",
  usar_codigo: "En esta conexión la persona se vincula con un código: genéralo y envíaselo.",
  usar_numero: "En esta conexión se autoriza escribiendo el número, no con un código.",
  no_restringida: "Restringe primero el acceso de la conexión para generar un código.",
  no_restringible: "Este tipo de conexión no admite acceso restringido.",
  personal_en_conexion_publica:
    "Esta conexión tiene un asistente personal: quítalo de la conexión antes de volverla pública.",
};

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
