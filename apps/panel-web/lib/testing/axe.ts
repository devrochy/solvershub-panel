import axe from "axe-core";

/**
 * axe no admite dos corridas a la vez («Axe is already running»). Si un test pasa de su timeout, vitest sigue con
 * el siguiente, pero la corrida del cortado sigue viva: sin esta cola, todos los `violacionesGraves` que vienen
 * detrás en el mismo archivo caían en cadena (catalogo-a11y, 2026-12-18). Cada llamada espera a que termine la
 * anterior, haya fallado o no.
 */
let cola: Promise<unknown> = Promise.resolve();

export interface OpcionesDeRevision {
  /**
   * Se ejecuta en el turno de esta revisión, justo antes de axe: para dejar el DOM como lo necesita (p. ej. montar
   * solo las piezas que se revisan). Al ir en la cola, no pisa el DOM de una corrida anterior que siga viva.
   */
  preparar?: () => void;
}

/**
 * Violaciones de accesibilidad graves (`serious` o `critical`) de un fragmento del DOM,
 * en un formato legible para el mensaje del test (HU-UI-04).
 *
 * `color-contrast` va apagado: jsdom no calcula estilos ni layout, así que axe no puede
 * medirlo. El contraste de los temas lo verifica `brand/tokens/contrast.mjs` en el CI.
 * `region` también va apagado porque se prueban páginas sin el shell (sin landmarks).
 *
 * Acepta un contexto de axe (`include`/`exclude`) para revisar una página grande por partes.
 */
export function violacionesGraves(
  contenedor: Element | axe.ElementContext,
  { preparar }: OpcionesDeRevision = {},
): Promise<string[]> {
  const turno = cola.then(async () => {
    preparar?.();
    return revisar(contenedor);
  });
  cola = turno.catch(() => undefined);
  return turno;
}

async function revisar(contenedor: Element | axe.ElementContext): Promise<string[]> {
  const resultado = await axe.run(contenedor, {
    resultTypes: ["violations"],
    rules: {
      "color-contrast": { enabled: false },
      region: { enabled: false },
    },
  });
  return resultado.violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => `${v.id} (${v.impact}, ${v.nodes.length}): ${v.help} → ${v.nodes[0]?.target.join(" ")}`);
}
