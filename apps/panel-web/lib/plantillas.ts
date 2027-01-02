import { localized, localizedList, t as i18nT } from "@/lib/i18n";

/**
 * Plantillas de WhatsApp por evento (HU-ARCH-13, ADR-0108): lógica pura del editor
 * y del selector del operador.
 */

/** Etiqueta de un evento del catálogo. */
export const EVENTO: Record<string, string> = localized(() => ({
  "subscription.charge_created": i18nT("Subscription charge generated"),
  "subscription.charge_reminder": i18nT("Subscription payment reminder"),
  "subscription.paused": i18nT("Subscription paused for nonpayment"),
  "subscription.trial_ending": i18nT("End of free trial"),
  "appointment.confirmed": i18nT("Appointment booked from the panel"),
  "appointment.reminder": i18nT("Appointment reminder"),
  "appointment.no_show": i18nT("Missed appointment: offer to reschedule"),
  "provisioning.invitation": i18nT("Access to the purchased business"),
  "inmobiliario.visita_agendada": i18nT("Property visit booked"),
  "inmobiliario.visita_reprogramada": i18nT("Property visit rescheduled"),
  "inmobiliario.visita_cancelada": i18nT("Property visit canceled"),
  "inmobiliario.visita_realizada": i18nT("Property visit done"),
  "inmobiliario.visita_no_asistida": i18nT("Missed property visit"),
  "inmobiliario.visita_encuesta": i18nT("Survey after the property visit"),
  "inmobiliario.contrato_en_mora": i18nT("Lease past due"),
  "inmobiliario.canon_ajuste_notificado": i18nT("Annual rent increase"),
  "inmobiliario.alerta_coincidencia": i18nT("New property that matches the search"),
  "inmobiliario.reenganche_lead": i18nT("Follow-up with an inactive lead"),
  "inmobiliario.captacion_aprobada": i18nT("Listing intake approved"),
  "inmobiliario.captacion_rechazada": i18nT("Listing intake rejected"),
  "inmobiliario.precio_bajo": i18nT("Price drop on a property"),
}));

export function eventoLabel(evento: string): string {
  if (EVENTO[evento]) return EVENTO[evento];
  // Un evento nuevo del servidor: sin el prefijo del módulo ni guiones, nunca la clave tal cual.
  const texto = (evento.split(".").pop() ?? evento).replace(/_/g, " ");
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/** Cuerpo con los `{{n}}`/`{{nombre}}` reemplazados; lo que falta queda como `[n]`. */
export function rellenarCuerpo(cuerpo: string, valores: Record<string, string>): string {
  return cuerpo.replace(/\{\{\s*([A-Za-z0-9_]+)\s*\}\}/g, (_m, nombre: string) => {
    const valor = valores[nombre]?.trim();
    return valor ? valor : `[${nombre}]`;
  });
}

/** Mapeo placeholder → ruta, en la forma que espera la API (lista o con nombre). */
export function mapeoParaApi(
  variables: string[],
  named: boolean,
  rutas: Record<string, string>,
): string[] | Record<string, string> {
  if (named) return Object.fromEntries(variables.map((v) => [v, rutas[v] ?? ""]));
  return variables.map((v) => rutas[v] ?? "");
}

/** Rutas actuales de un mapeo guardado, por placeholder. */
export function rutasDesdeApi(
  variables: string[],
  guardado: string[] | Record<string, string> | undefined,
): Record<string, string> {
  if (!guardado) return {};
  if (Array.isArray(guardado)) {
    return Object.fromEntries(variables.map((v, i) => [v, guardado[i] ?? ""]));
  }
  return Object.fromEntries(variables.map((v) => [v, guardado[v] ?? ""]));
}

/** Placeholders sin completar (para no dejar enviar ni guardar a medias). */
export function faltantes(variables: string[], valores: Record<string, string>): string[] {
  return variables.filter((v) => !valores[v]?.trim());
}

/** Clave estable de una plantilla en un `<select>`. */
export function claveDePlantilla(nombre: string, idioma: string): string {
  return `${nombre}|${idioma}`;
}

/**
 * Avisos sin plantilla de los últimos 7 días, separados por origen (SPEC-40): los de un evento se arreglan en
 * «Plantillas por evento»; los de una plantilla con opciones, en «Plantillas con opciones». Un backend que
 * todavía no manda el desglose (o lo manda en cero con un total) cuenta todo como evento, como antes.
 */
export function desglosarFaltantes(datos: {
  total_7d: number;
  total_eventos_7d?: number | null;
  total_opciones_7d?: number | null;
  recent?: { tipo?: string | null; clave?: string | null }[] | null;
}): { eventos: number; opciones: number; clavesDeOpciones: string[] } {
  const opciones = Math.max(0, datos.total_opciones_7d ?? 0);
  const conDesglose = (datos.total_eventos_7d ?? 0) + opciones > 0;
  const eventos = conDesglose ? Math.max(0, datos.total_eventos_7d ?? 0) : datos.total_7d;
  const claves: string[] = [];
  for (const item of datos.recent ?? []) {
    if (item.tipo === "opcion" && item.clave && !claves.includes(item.clave)) claves.push(item.clave);
  }
  return { eventos, opciones: conDesglose ? opciones : 0, clavesDeOpciones: claves.slice(0, 3) };
}

/**
 * Texto de respaldo por canal de los avisos por evento (ADR-0178 D2). Las claves son el tipo de conexión (el canal
 * solo no distingue WhatsApp Meta de QR). Solo se envían si el master enciende `avisos_por_canal` en el negocio.
 */
export const TEXTO_POR_CANAL_MAX = 1000;

export type CanalDeTexto = { tipo: string; etiqueta: string; ayuda: string };

export const CANALES_DE_TEXTO: readonly CanalDeTexto[] = localizedList(() => [
  {
    tipo: "whatsapp_waweb",
    etiqueta: i18nT("WhatsApp via QR"),
    ayuda: i18nT("Sent only if your QR connection allows writing first, within the daily limit and not paused."),
  },
  { tipo: "webchat", etiqueta: i18nT("Web chat"), ayuda: i18nT("It's saved in the conversation and the chat shows it to the customer.") },
  {
    tipo: "messenger_meta",
    etiqueta: "Messenger",
    ayuda: i18nT("Only sent if the customer wrote in the last 24 hours."),
  },
  {
    tipo: "instagram_meta",
    etiqueta: "Instagram",
    ayuda: i18nT("Only sent if the customer wrote in the last 24 hours."),
  },
]);

const TIPO_QR = "whatsapp_waweb";

/** Eventos de cobranza (Ley 2300): la API no les admite texto por QR porque no garantiza el horario de entrega. */
const EVENTOS_DE_COBRANZA = new Set([
  "subscription.charge_created",
  "subscription.charge_reminder",
  "subscription.paused",
]);

export function admiteTextoPorCanal(evento: string, tipo: string): boolean {
  return !(tipo === TIPO_QR && EVENTOS_DE_COBRANZA.has(evento));
}

/** Variables que cita un texto, en cualquiera de los dialectos de la API (`{a.b}`, `{x}`, `{{n}}`), sin repetir. */
export function variablesDelTexto(texto: string): string[] {
  const vistas: string[] = [];
  for (const m of texto.matchAll(/\{\{\s*([A-Za-z0-9_]+)\s*\}\}|\{([^{}]*)\}/g)) {
    const nombre = m[1] ?? m[2];
    if (nombre && !vistas.includes(nombre)) vistas.push(nombre);
  }
  return vistas;
}

/** Variables del texto que el evento no permite (la API rechaza el guardado completo si hay alguna). */
export function variablesNoPermitidas(texto: string, permitidas: string[]): string[] {
  return variablesDelTexto(texto).filter((v) => !permitidas.includes(v));
}

/**
 * Textos por canal listos para la API: sin los vacíos y sin el de QR en los eventos de cobranza.
 * La API reemplaza los guardados del evento por lo que reciba, así que se manda el conjunto completo.
 */
export function textosPorCanalParaApi(evento: string, textos: Record<string, string>): Record<string, string> {
  const salida: Record<string, string> = {};
  for (const { tipo } of CANALES_DE_TEXTO) {
    const texto = (textos[tipo] ?? "").trim();
    if (texto && admiteTextoPorCanal(evento, tipo)) salida[tipo] = texto;
  }
  return salida;
}

/** Módulo de cada aviso, para agruparlos como el menú (PLA-08). */
export function moduloDeEvento(evento: string): string {
  if (evento.startsWith("subscription.")) return i18nT("Subscriptions");
  if (evento.startsWith("appointment.")) return i18nT("Scheduling");
  if (evento.startsWith("inmobiliario.")) return i18nT("Real estate");
  return i18nT("Other notices");
}

/** Los avisos en grupos por módulo, en el orden en que llegan. */
export function avisosPorModulo<T extends { event: string }>(eventos: readonly T[]): { modulo: string; eventos: T[] }[] {
  const grupos: { modulo: string; eventos: T[] }[] = [];
  for (const ev of eventos) {
    const modulo = moduloDeEvento(ev.event);
    let grupo = grupos.find((g) => g.modulo === modulo);
    if (!grupo) {
      grupo = { modulo, eventos: [] };
      grupos.push(grupo);
    }
    grupo.eventos.push(ev);
  }
  return grupos;
}

export type EstadoDeAviso = { etiqueta: string; tono: "success" | "warning" | "neutral"; detalle: string };

/**
 * Qué le llega al cliente con lo configurado (PLA-07): con plantilla aprobada sale siempre; con solo texto,
 * únicamente a quien escribió en las últimas 24 horas; sin nada, no sale.
 */
export function estadoDeAviso(aviso: { plantilla: string; respaldo: string; porCanal: Record<string, string> }): EstadoDeAviso {
  const canales = Object.values(aviso.porCanal).filter((t) => t.trim()).length;
  const conCanales = canales > 0 ? (canales === 1 ? ` · ${i18nT("1 channel with its own text")}` : ` · ${i18nT("{canales} channels with their own text", { canales })}`) : "";
  if (aviso.plantilla) return { etiqueta: i18nT("With template"), tono: "success", detalle: i18nT("Also sent outside the 24 hours{conCanales}", { conCanales }) };
  if (aviso.respaldo.trim() || canales > 0)
    return { etiqueta: i18nT("Only within 24 hours"), tono: "warning", detalle: i18nT("Not sent outside the 24 hours{conCanales}", { conCanales }) };
  return { etiqueta: i18nT("No notice"), tono: "neutral", detalle: i18nT("No template or text") };
}

/** «Nombre del cliente, Monto del cargo»: los datos que admite un aviso, en palabras (PLA-05). */
export function datosEnPalabras(variables: Record<string, string>): string {
  return Object.values(variables).join(", ");
}
