/**
 * Estación «Cobros» de la ruta de lanzamiento (antes «Habilidades», HU-UX-28): lógica pura de sus preguntas. Lo que el
 * agente ya sabe hacer por su tipo no se pregunta ni se lista (dueño, 2026-12-22); las frases, las acciones y las
 * tools HTTP viven solo en Personalizar.
 */
import type { FormasDePago, Metodo } from "@/lib/formas-de-pago";
import { enPalabras, type HorarioDelAgente } from "@/lib/horario-del-agente";

/** La bajada de la estación: cuántas preguntas tiene. */
export function bajadaDeCobros(preguntas: number): string {
  return `${preguntas === 1 ? "Una pregunta" : "Dos preguntas"}. Lo demás ya lo sabe hacer.`;
}

/**
 * El horario con que atiende el agente, solo para leer: el propio si lo tiene; si no, el del negocio. Sin
 * respuesta de la API usa el horario del negocio de Configuración (`negocio.horario`).
 */
export function lineaDelHorario(horario: HorarioDelAgente | null | undefined, delNegocio: string | null): string {
  if (horario?.source === "agente") return `Atiende en su propio horario: ${enPalabras(horario.schedule)}`;
  const delNegocioEnPalabras = horario ? enPalabras(horario.business_hours) : delNegocio;
  return `Atiende en el horario del negocio: ${delNegocioEnPalabras || "sin horario definido"}`;
}

/** Qué formas de pago están encendidas. */
export type FormasElegidas = Partial<Record<Metodo, boolean>>;

export function elegidasDe(formas: FormasDePago): FormasElegidas {
  return Object.fromEntries(formas.forms.map((f) => [f.method, f.enabled]));
}

/** Si lo elegido cambió frente a lo guardado (si no, no se llama a la API). */
export function formasCambiaron(formas: FormasDePago, elegidas: FormasElegidas): boolean {
  return formas.forms.some((f) => (elegidas[f.method] ?? f.enabled) !== f.enabled);
}
