import { locale } from "@/lib/i18n";

import tabla from "@/lib/i18n/api.json";

/**
 * La API escribe sus catálogos y sus errores en español. Esta es la única tabla que los pasa a inglés; lo que no está
 * en ella sale igual. Con un texto nuevo en el backend, agrega su fila a `api.json`.
 */
const TEXTOS: Record<string, string> = tabla.textos;

const escapar = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const PATRONES = Object.entries(tabla.patrones).map(
  ([es, en]) => [new RegExp(`^${es.split("{}").map(escapar).join("(.+?)")}$`), en] as const,
);

/** Un texto fijo de la API (por ejemplo, el mensaje de un error) en el idioma de la persona. */
export function textoDeLaApi(texto: string): string {
  if (locale() === "es") return texto;
  if (Object.prototype.hasOwnProperty.call(TEXTOS, texto)) return TEXTOS[texto];
  for (const [patron, en] of PATRONES) {
    const datos = patron.exec(texto);
    if (datos) {
      let i = 0;
      return en.replace(/\{\}/g, () => datos[++i] ?? "");
    }
  }
  return texto;
}

/**
 * Rutas cuya respuesta es interfaz (catálogos), no datos del negocio. Un producto o un tipo de pago que el dueño llamó
 * «Transferencia» se queda como él lo escribió: por eso la lista es cerrada.
 */
const CATALOGOS =
  /^\/(admin\/(settings\/(catalog|guardrails|asistente|media|message-templates)|agent-types|agent-superpowers|skill-catalog|agents\/[^/]+\/requirements|plugins|onboarding|coordinator|plan|meta\/(checklist|health|production-readiness))|feedback\/catalogo|plantillas-opciones\/catalogo-variables|me\/notifications)(\/|\?|$)/;

/** Campos que se muestran. Claves, valores y ejemplos de frases del agente no entran. */
const CAMPOS = new Set([
  "titulo", "title", "etiqueta", "label", "group_label", "nombre", "name", "display_name", "descripcion", "description",
  "explicacion", "explanation", "ayuda", "help", "nota", "motivo", "texto", "text", "ejemplo", "unidad", "guia", "guide",
]);

function recorrer(valor: unknown, campo: string): unknown {
  if (typeof valor === "string") return CAMPOS.has(campo) ? textoDeLaApi(valor) : valor;
  if (Array.isArray(valor)) return valor.map((v) => (typeof v === "string" ? v : recorrer(v, campo)));
  if (valor && typeof valor === "object") {
    return Object.fromEntries(Object.entries(valor).map(([k, v]) => [k, recorrer(v, k)]));
  }
  return valor;
}

/** La respuesta de la API con sus rótulos en el idioma de la persona. Solo toca los catálogos. */
export function respuestaDeLaApi<T>(ruta: string, datos: T): T {
  if (locale() === "es" || !CATALOGOS.test(ruta)) return datos;
  return recorrer(datos, "") as T;
}
