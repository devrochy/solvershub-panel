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
 * Rutas cuya respuesta trae rótulos escritos por el backend, con los campos exactos que lo son. La lista es cerrada: un
 * agente, un producto o un tipo de pago que el dueño llamó «Ventas» se queda como lo escribió, también si la pantalla
 * lo vuelve a guardar. Antes de sumar una ruta, revisa que ninguno de esos campos lleve datos del negocio.
 */
const ROTULOS: readonly (readonly [RegExp, readonly string[]])[] = [
  [
    /^\/admin\/settings\/catalog$/,
    ["titulo", "etiqueta", "explicacion", "ayuda", "nota", "motivo", "ejemplo", "unidad"],
  ],
  [/^\/admin\/settings\/guardrails$/, ["etiqueta", "explicacion"]],
  [/^\/admin\/settings\/media$/, ["label"]],
  // Propuesta del asistente de configuración: `actual` y `propuesto` son valores, no rótulos.
  [/^\/admin\/settings\/asistente\/\w+\/(vista-previa|aplicar)$/, ["etiqueta", "motivo"]],
  [
    /^\/admin\/agent-types$/,
    ["name", "title", "description", "text", "help", "label", "explanation", "group_label"],
  ],
  [/^\/admin\/agent-superpowers$/, ["title", "description", "group_label"]],
  [/^\/admin\/agents\/[^/]+\/requirements$/, ["title", "explanation"]],
  [/^\/admin\/agents\/[^/]+\/posibles$/, ["name", "label", "description"]],
  [/^\/admin\/skill-catalog$/, ["name", "description"]],
  [/^\/admin\/plugins$/, ["display_name", "description"]],
  [/^\/admin\/onboarding$/, ["titulo", "explicacion"]],
  // Los nombres de agentes (`name`) no entran: solo las métricas del plan.
  [/^\/admin\/plan$/, ["label"]],
  [/^\/admin\/meta\/checklist\/\w+$/, ["label"]],
  [/^\/feedback\/catalogo$/, ["etiqueta"]],
  [/^\/plantillas-opciones\/catalogo-variables$/, ["descripcion"]],
  [/^\/me\/notifications$/, ["title"]],
  // Qué parte de un ajuste no se hizo. Los demás textos de la respuesta son del negocio.
  [/^\/pack\/commerce\/tienda\/ajustes(\/|$)/, ["mensaje"]],
];

function recorrer(valor: unknown, campos: readonly string[]): unknown {
  if (Array.isArray(valor)) return valor.map((v) => recorrer(v, campos));
  if (!valor || typeof valor !== "object") return valor;
  return Object.fromEntries(
    Object.entries(valor).map(([k, v]) => [
      k,
      typeof v === "string" ? (campos.includes(k) ? textoDeLaApi(v) : v) : VALORES.includes(k) ? v : recorrer(v, campos),
    ]),
  );
}

/** Ramas con valores del negocio dentro de una respuesta de rótulos. */
const VALORES = ["actual", "propuesto", "por_defecto", "values", "phrases"];

/** La respuesta de la API con sus rótulos en el idioma de la persona. */
export function respuestaDeLaApi<T>(ruta: string, datos: T): T {
  if (locale() === "es") return datos;
  const limpia = ruta.replace(/\?.*$/, "");
  const regla = ROTULOS.find(([patron]) => patron.test(limpia));
  return regla ? (recorrer(datos, regla[1]) as T) : datos;
}
