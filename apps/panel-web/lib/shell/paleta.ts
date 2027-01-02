import type { LucideIcon } from "lucide-react";

import { NAV_GROUPS, type NavGroupDef } from "@/components/shell/nav";
import type { SearchItem, SearchSection } from "@/lib/api/types";
import { gruposVisibles, hojaDe, rutasDelMenu, type Permisos } from "@/lib/shell/navegacion";
import type { EstadoModulo } from "@/lib/shell/modulos";
import { localizedList, t as i18nT } from "@/lib/i18n";

/**
 * Índice de la paleta de comandos (HU-DS-05). Todo sale del menú (`nav.ts`) y de los
 * permisos de `/admin/me`: lo que el usuario no ve en el menú tampoco aparece aquí.
 */

/** Packs del negocio (ADR-0019): un pack apagado no aparece en la paleta. */
export type PacksDelNegocio = Record<string, { enabled: boolean }>;

export type EntradaSeccion = {
  id: string;
  /** "Cobranza › Promesas": el grupo da contexto cuando dos secciones se llaman igual. */
  label: string;
  nombre: string;
  grupo: string;
  href: string;
  icon: LucideIcon;
};

export function seccionesDePaleta(
  permisos: Permisos,
  packs: PacksDelNegocio = {},
  grupos: NavGroupDef[] = NAV_GROUPS,
  esMaster = false,
  modulos: Record<string, EstadoModulo> = {},
): EntradaSeccion[] {
  const vistas = new Set<string>();
  const entradas: EntradaSeccion[] = [];
  const visibles = gruposVisibles(permisos, grupos, esMaster).map(({ group, visible }) => ({ ...group, items: visible }));
  for (const ruta of rutasDelMenu(visibles)) {
    const { group, entrada, tab } = ruta;
    if (entrada.pack) {
      const estado = modulos[entrada.pack];
      if (estado ? estado !== "habilitado" : packs[entrada.pack]?.enabled === false) continue;
    }
    const item = hojaDe(ruta);
    if (!item.ready || vistas.has(item.href)) continue;
    vistas.add(item.href);
    // Una pestaña se nombra por su entrada ("Cobranza › Promesas"); una entrada, o la pestaña
    // que se llama como su entrada ("Conversaciones"), por su grupo.
    const contexto = tab && tab.label !== entrada.label ? entrada.label : group.label;
    entradas.push({
      id: `seccion:${item.href}`,
      label: `${contexto} › ${item.label}`,
      nombre: item.label,
      grupo: contexto,
      href: item.href,
      icon: item.icon,
    });
  }
  return entradas;
}

export type TipoAccion =
  | "pausar-asistente"
  | "reactivar-asistente"
  | "cambiar-tema"
  | "plegar-menu"
  | "ayuda-atajos"
  | "alternar-atajos";

export type EntradaAccion = { id: TipoAccion; label: string; palabras: string[] };

/**
 * Acciones rápidas. Pausar y reactivar el asistente solo con permiso de escritura en
 * Configuración (las mismas reglas que el formulario de Identidad).
 */
export function accionesDePaleta({
  puedeEditarAsistente,
  asistentePausado,
  atajosActivos,
}: {
  puedeEditarAsistente: boolean;
  asistentePausado: boolean;
  atajosActivos: boolean;
}): EntradaAccion[] {
  const acciones: EntradaAccion[] = [];
  if (puedeEditarAsistente) {
    acciones.push(
      asistentePausado
        ? { id: "reactivar-asistente", label: i18nT("Resume assistant"), palabras: ["bot", "responder", "activar"] }
        : { id: "pausar-asistente", label: i18nT("Pause assistant"), palabras: ["bot", "detener", "apagar"] },
    );
  }
  acciones.push(
    { id: "cambiar-tema", label: i18nT("Switch between light and dark theme"), palabras: ["modo", "oscuro", "claro"] },
    { id: "plegar-menu", label: i18nT("Collapse or expand the menu"), palabras: [i18nT("sidebar"), "sidebar"] },
    { id: "ayuda-atajos", label: i18nT("View keyboard shortcuts"), palabras: ["ayuda", "teclas"] },
    {
      id: "alternar-atajos",
      label: atajosActivos ? i18nT("Turn off single-key shortcuts") : i18nT("Turn on single-key shortcuts"),
      palabras: ["accesibilidad", "teclado"],
    },
  );
  return acciones;
}

/** Minúsculas y sin tildes: "configuracion" encuentra "Configuración". */
export function normalizar(texto: string): string {
  return texto.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();
}

/**
 * Puntaje de una entrada para la consulta. `textos` va de más a menos importante (el
 * nombre de la sección y después su grupo): 3 si una palabra del primero empieza con la
 * consulta, 2 si una de los demás, 1 si la contiene en otro lugar, 0 si no coincide. Así
 * "co" trae primero Conversaciones y Conexiones, y después todo Cobranza y Configuración.
 */
export function puntaje(textos: string[], consulta: string): number {
  const q = normalizar(consulta);
  if (!q) return 1;
  let mejor = 0;
  textos.forEach((texto, indice) => {
    const t = normalizar(texto);
    if (t.split(/[\s›/]+/).some((palabra) => palabra.startsWith(q))) mejor = Math.max(mejor, indice === 0 ? 3 : 2);
    else if (t.includes(q)) mejor = Math.max(mejor, 1);
  });
  return mejor;
}

/** Filtra y ordena por puntaje, conservando el orden del menú en los empates. */
export function filtrar<T>(entradas: T[], consulta: string, textos: (entrada: T) => string[]): T[] {
  return entradas
    .map((entrada, indice) => ({ entrada, indice, p: puntaje(textos(entrada), consulta) }))
    .filter(({ p }) => p > 0)
    .sort((a, b) => b.p - a.p || a.indice - b.indice)
    .map(({ entrada }) => entrada);
}

/** Resultado de `GET /api/v1/search` (ADR-0096), con los tipos del OpenAPI. */
/** El subtítulo de una cita trae la fecha de la API en UTC («Cita · 2027-01-05T15:00:00+00:00»): va en la hora del negocio. */
export function conFechaLocal(subtitulo: string, fechaHora: (iso: string) => string): string {
  return subtitulo.replace(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})/g, (iso) => fechaHora(iso));
}

export type ItemBusqueda = SearchItem;
export type SeccionBusqueda = SearchSection;

/**
 * A dónde lleva cada resultado. Con ficha propia va a la ficha; sin ficha, a la lista
 * de su sección (filtrada si la lista acepta `?q=`).
 */
export function rutaDeResultado(item: ItemBusqueda): string | null {
  const q = encodeURIComponent(item.titulo);
  switch (item.tipo) {
    case "conversacion":
      return `/conversations?c=${item.id}`;
    case "cliente":
      return `/leads?q=${q}`;
    case "cliente_cobranza":
      return `/collections/customers/${item.id}`;
    case "promesa": {
      const cliente = item.extra?.clienteId;
      return typeof cliente === "string" ? `/collections/customers/${cliente}` : "/collections/promises";
    }
    case "producto":
      return "/commerce/products";
    case "pedido":
      return "/commerce/orders";
    case "cita":
      return "/calendar";
    default:
      return null;
  }
}

/**
 * Atajos de dos teclas `g` + letra (ADR-0003), con los nombres del menú v2 (HU-UX-02).
 * Cada uno lleva a la primera página que el usuario puede ver; si no ve ninguna, no hace nada.
 */
export const ATAJOS_IR: { tecla: string; label: string; hrefs: string[] }[] = localizedList(() => [
  { tecla: "i", label: i18nT("Overview"), hrefs: ["/dashboard"] },
  { tecla: "a", label: i18nT("Escalations"), hrefs: ["/escalations"] },
  { tecla: "c", label: i18nT("Conversations"), hrefs: ["/conversations"] },
  { tecla: "v", label: i18nT("Collections or Sales"), hrefs: ["/collections", "/commerce"] },
]);

export function destinoDeAtajo(tecla: string, secciones: EntradaSeccion[]): string | null {
  const atajo = ATAJOS_IR.find((a) => a.tecla === tecla.toLowerCase());
  if (!atajo) return null;
  const permitidas = new Set(secciones.map((s) => s.href));
  return atajo.hrefs.find((href) => permitidas.has(href)) ?? null;
}

/** Un campo donde se escribe: ahí los atajos de una tecla no se disparan. */
export function esCampoEditable(destino: EventTarget | null): boolean {
  const el = destino as HTMLElement | null;
  return Boolean(el?.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el?.tagName ?? ""));
}
