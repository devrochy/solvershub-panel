/**
 * Aviso de tratamiento de datos (HU-CRM-16): lógica pura de la tarjeta de Configuración y de la ficha del
 * cliente. El texto del aviso se muestra en el chat; lo que el cliente responde queda como consentimiento
 * con la versión del texto. Nada de esto afirma cumplimiento de ninguna ley: el texto debe revisarlo quien
 * asesora legalmente al negocio.
 */
import type { components } from "@/lib/api/schema";
import { localized, t } from "@/lib/i18n";

export type AvisoDatos = components["schemas"]["AvisoDatosOut"];
export type ConsentimientoDatos = components["schemas"]["ConsentimientoDatosOut"];
export type EstadoAviso = ConsentimientoDatos["estado"];

export const MAX_TEXTO_AVISO = 1000;

export const ESTADO_AVISO: Record<EstadoAviso, { etiqueta: string; tono: "success" | "danger" | "neutral" | "warning" }> = localized(() => ({
  sin_aviso: { etiqueta: t("No notice yet"), tono: "neutral" },
  informado: { etiqueta: t("Informed, no reply"), tono: "warning" },
  otorgado: { etiqueta: t("Accepted data processing"), tono: "success" },
  revocado: { etiqueta: t("Doesn't authorize saving their data"), tono: "danger" },
}));

export const ORIGEN_AVISO: Record<string, string> = localized(() => ({
  aviso_en_chat: t("in the chat"),
  ficha: t("from the profile"),
}));

/** Cuerpo del PUT del aviso. `confirmo` solo importa al activarlo: el backend exige la revisión legal. */
export function cuerpoDelAviso(activo: boolean, texto: string, confirmo: boolean) {
  return { activo, texto: texto.trim(), confirmo_revision_legal: activo ? confirmo : false };
}

/** ¿Puede activar? Necesita confirmar la revisión legal y, si va a usar texto propio, que no esté vacío. */
export function puedeActivar(texto: string, confirmo: boolean, esBorrador: boolean): boolean {
  if (!confirmo) return false;
  return texto.trim().length > 0 || esBorrador;
}

/** Mensaje claro para un error del backend al guardar el aviso. */
export function mensajeDeErrorAviso(status: number | undefined, error?: string): string {
  if (status === 403) return t("You don't have permission to change this. Ask whoever manages the business for access.");
  if (status === 422) return error && error.trim() ? error : t("Check the notice text and try again.");
  return error && error.trim() ? error : t("Couldn't save the notice.");
}

/**
 * El estado del aviso en una línea, para «Opciones avanzadas» de la estación 3 (HU-UX-29): si está activo y, si
 * no, si el texto sigue siendo el borrador sin revisión legal.
 */
export function estadoDelAviso(aviso: AvisoDatos): string {
  if (aviso.activo) return t("Active: the agent shows it before asking for personal data.");
  if (aviso.es_borrador && !aviso.texto_propio) return t("Off. The text is a draft without legal review.");
  return t("Off. It has its own text ready to activate.");
}

/** ¿Vale la pena mostrar este bloque en la ficha? Solo con el aviso activo o si ya hay historia. */
export function mostrarEnFicha(datos: ConsentimientoDatos | null): boolean {
  return Boolean(datos && (datos.aviso_activo || datos.historial.length > 0));
}

/** El dueño puede retirar los datos mientras no estén ya retirados. */
export function puedeRetirarDatos(datos: ConsentimientoDatos | null): boolean {
  return Boolean(datos) && datos?.estado !== "revocado";
}

/** Mensaje claro para un error al retirar los datos (solo dueño o master). */
export function mensajeDeErrorAlRetirar(status: number | undefined, error?: string): string {
  if (status === 403) return t("Only the business owner can withdraw a customer's data.");
  return error && error.trim() ? error : t("Couldn't withdraw the data.");
}
