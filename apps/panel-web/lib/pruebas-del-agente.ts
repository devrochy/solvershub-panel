import type {
  EscenarioDePrueba,
  PruebasEscenarioInforme,
  PruebasEstimado,
  PruebasEstimadoDeK,
  PruebasInforme,
  PruebasIntento,
} from "@/lib/api/types";
import { formatNumber } from "@/lib/format";
import { localized, t } from "@/lib/i18n";

/**
 * Pruebas del agente (SPEC-53, HU-AOS-105, ADR-0212): lógica pura de la pestaña «Pruebas». Estados en palabras,
 * el costo de cada k, el resultado por escenario y los errores de la API en el idioma del dueño. Nunca se
 * muestra un enum crudo.
 */

/** La pestaña solo existe en la ficha de un especialista activo y con la bandera encendida en este entorno. */
export function pruebasHabilitadas(valor: string | undefined): boolean {
  const v = (valor ?? "").trim().toLowerCase();
  return v === "1" || v === "true" || v === "si" || v === "on";
}

export type Tono = "success" | "danger" | "warning" | "info" | "neutral";

export const ESTADO_DE_ESCENARIO: Record<
  EscenarioDePrueba["estado"],
  { label: string; tono: Tono }
> = localized(() => ({
  borrador: { label: t("Draft"), tono: "warning" },
  aprobado: { label: t("Approved"), tono: "success" },
}));

export const ORIGEN_DE_ESCENARIO: Record<EscenarioDePrueba["origen"], string> =
  { ia: "IA", manual: "Manual" };

/** Estados de la corrida (`estado` llega como texto libre del API). */
export function estadoDeCorrida(estado: string): { label: string; tono: Tono } {
  switch (estado) {
    case "en_cola":
      return { label: t("Queued"), tono: "neutral" };
    case "corriendo":
      return { label: t("In progress"), tono: "info" };
    case "terminada":
      return { label: t("Finished||terminada"), tono: "success" };
    case "cancelada":
      return { label: t("Canceled"), tono: "neutral" };
    case "cortada_por_tope":
      return { label: t("Stopped at the limit"), tono: "warning" };
    case "fallo":
      return { label: t("Couldn't complete"), tono: "danger" };
    default:
      return { label: t("No status"), tono: "neutral" };
  }
}

/** ¿La corrida sigue viva? Mientras sea así el panel consulta su avance. */
export function corridaEnCurso(estado: string): boolean {
  return estado === "en_cola" || estado === "corriendo";
}

export const ESTADO_DE_INTENTO: Record<
  PruebasIntento["estado"],
  { label: string; tono: Tono }
> = localized(() => ({
  pasa: { label: t("Passed"), tono: "success" },
  falla: { label: t("Failed"), tono: "danger" },
  no_se_pudo_probar: { label: t("Couldn't test"), tono: "neutral" },
}));

/** Cómo terminó la conversación simulada. */
export function finDeIntento(fin: string | null): string | null {
  switch (fin) {
    case "objetivo":
      return t("The customer got what they wanted.");
    case "se_rindio":
      return t("The customer gave up.");
    case "tope":
      return t("The conversation reached the turn limit.");
    default:
      return null;
  }
}

export const TIPO_DE_ARREGLO = localized(() => ({
  regla: t("New rule"),
  respuesta: t("New reply"),
  dato: t("Missing information||dato-que"),
} as const));

export const TITULO_DE_ARREGLO = localized(() => ({
  regla: t("Add a rule to the agent."),
  respuesta: t("Add a reply to the agent."),
  dato: t("Fill in a business detail."),
} as const));

/** Por qué «Aplicar al borrador» no está disponible. */
export function motivoNoAplicable(
  motivo: string | null | undefined,
  seccion?: string | null,
): string | null {
  switch (motivo) {
    case "tipo":
      return seccion
        ? t("This fix is done by hand, in {seccion}.", { seccion })
        : t("This fix is done by hand in Customize.");
    case "sin_borrador":
      return t("The agent has no open draft. Open Customize to create it and come back here.");
    case "ya_aplicado":
      return t("This fix is already in the draft.");
    case null:
    case undefined:
      return null;
    default:
      return t("This fix can't be applied now.");
  }
}

/** Los errores de la API de pruebas, en palabras del dueño. Lo que no está aquí usa el mensaje del servidor. */
export const ERROR_DE_PRUEBAS: Record<string, string> = localized(() => ({
  corrida_en_curso:
    t("A run is already in progress. Wait for it to finish or cancel it to start another."),
  corridas_por_dia:
    t("You reached the maximum number of runs in the last 24 hours. Try again later."),
  demasiados_escenarios: t("Choose up to 20 scenarios per run."),
  sin_escenarios: t("Approve at least one scenario to run a test."),
  escenario_no_aprobado:
    t("Only approved scenarios are tested. Approve the ones in draft."),
  sin_fallidas: t("There are no failed scenarios to test again."),
  k_fuera_de_rango:
    t("That number of repetitions isn't allowed in your business."),
  titulo_repetido: t("You already have a scenario with that title."),
  en_curso:
    t("A run is in progress: scenarios can't be changed until it finishes."),
  tope_de_escenarios:
    t("You reached this agent's maximum number of scenarios. Delete one to add another."),
  tool_desconocida:
    t("One of the actions you listed doesn't exist in this agent."),
  tools_en_conflicto:
    t("The same action can't be both expected and forbidden."),
  escenario_incompleto:
    t("The scenario is missing a title or what the customer asks for."),
  ia_no_disponible:
    t("AI isn't available right now. Try again in a few minutes."),
  propuesta_invalida:
    t("AI couldn't propose scenarios this time. Try again."),
  arreglo_ya_aplicado: t("This fix is already applied."),
  arreglo_no_aplicable:
    t("This fix is done by hand: the server can't write it into the draft."),
  sin_borrador:
    t("The agent has no open draft. Open Customize to create it."),
  sin_arreglo: t("This result has no suggested fix."),
  resultado_no_es_falla: t("Only a failed test can be flagged."),
  stale_lock_version:
    t("The draft changed while you were looking. Review the change again before applying it."),
  agente_archivado: t("Archived agents can't be tested. Reactivate it first."),
}));

/** Mensaje de un error del BFF: el texto propio del `code` si lo hay, si no el del servidor. */
export function mensajeDeError(
  error: { error?: string | null; code?: string | null } | null | undefined,
  respaldo: string,
): string {
  if (error?.code && ERROR_DE_PRUEBAS[error.code])
    return ERROR_DE_PRUEBAS[error.code];
  return typeof error?.error === "string" && error.error
    ? error.error
    : respaldo;
}

/** «1 vez», «3 veces». */
export function vecesEnPalabras(k: number): string {
  return k === 1 ? t("1 time") : t("{number} times", { number: formatNumber(k) });
}

/** «1 repetición», «3 repeticiones». */
export function repeticionesEnPalabras(k: number): string {
  return k === 1 ? t("1 repetition") : t("{number} repetitions", { number: formatNumber(k) });
}

/** El estimado de un k; si ese k no viene, el más cercano que sí. `null` si no hay ninguno. */
export function estimadoDeK(
  estimado: PruebasEstimado | null,
  k: number,
): PruebasEstimadoDeK | null {
  if (!estimado || estimado.por_k.length === 0) return null;
  return (
    estimado.por_k.find((p) => p.k === k) ??
    estimado.por_k[estimado.por_k.length - 1]
  );
}

/** Los k que se pueden elegir: de 1 al tope del negocio. */
export function opcionesDeK(estimado: PruebasEstimado | null): number[] {
  return estimado ? estimado.por_k.map((p) => p.k).sort((a, b) => a - b) : [];
}

/** Créditos que le faltan al negocio para correr con ese k; 0 si alcanza o no hay tope. */
export function creditosQueFaltan(
  estimado: PruebasEstimado | null,
  k: number,
): number {
  const fila = estimadoDeK(estimado, k);
  if (!fila || fila.alcanza || estimado?.saldo == null) return 0;
  return Math.max(0, fila.del_saldo - estimado.saldo);
}

/**
 * Resultado de un escenario con todos sus intentos. Las pruebas que el dueño marcó «esto no es una falla» salen
 * de la cuenta, igual que en el porcentaje del servidor.
 */
export type ResultadoDeEscenario = {
  estado: "pasa" | "falla" | "no_se_pudo_probar" | "sin_probar";
  label: string;
  tono: Tono;
  pasaron: number;
  total: number;
};

export function resultadoDeEscenario(
  e: PruebasEscenarioInforme | undefined,
): ResultadoDeEscenario {
  if (!e || e.intentos.length === 0)
    return {
      estado: "sin_probar",
      label: t("Not tested"),
      tono: "neutral",
      pasaron: 0,
      total: 0,
    };
  const vigentes = e.intentos.filter((i) => !i.juez_equivocado);
  const juzgables = vigentes.filter((i) => i.estado !== "no_se_pudo_probar");
  const pasaron = juzgables.filter((i) => i.estado === "pasa").length;
  const total = juzgables.length;
  if (vigentes.length === 0)
    return {
      estado: "pasa",
      label: t("Passed"),
      tono: "success",
      pasaron: 0,
      total: 0,
    };
  if (total === 0)
    return {
      estado: "no_se_pudo_probar",
      label: t("Couldn't test"),
      tono: "neutral",
      pasaron: 0,
      total: 0,
    };
  if (pasaron === total) {
    return {
      estado: "pasa",
      label:
        total === 1
          ? t("Passed")
          : t("Passed {number} of {number2}", { number: formatNumber(pasaron), number2: formatNumber(total) }),
      tono: "success",
      pasaron,
      total,
    };
  }
  return {
    estado: "falla",
    label:
      total === 1 || pasaron === 0
        ? t("Failed")
        : t("Passed {number} of {number2}", { number: formatNumber(pasaron), number2: formatNumber(total) }),
    tono: "danger",
    pasaron,
    total,
  };
}

/** Los escenarios del informe que fallaron (al menos un intento vigente falló), primero en la lista. */
export function ordenarPorFalla(
  escenarios: PruebasEscenarioInforme[],
): PruebasEscenarioInforme[] {
  const peso = (e: PruebasEscenarioInforme) =>
    resultadoDeEscenario(e).estado === "falla" ? 0 : 1;
  return [...escenarios].sort((a, b) => peso(a) - peso(b));
}

/** Cuántos escenarios fallaron: lo que ofrece «Volver a probar las N que fallaron». */
export function cuantosFallaron(informe: PruebasInforme): number {
  return informe.escenarios.filter(
    (e) => resultadoDeEscenario(e).estado === "falla",
  ).length;
}

/** Avance de la corrida en porcentaje para la barra (0 a 100). */
export function porcentajeDeAvance(
  informe: Pick<PruebasInforme, "progreso">,
): number {
  const { hechos, total } = informe.progreso;
  if (total <= 0) return 0;
  return Math.min(100, Math.round((hechos / total) * 100));
}

/** Estado de un escenario dentro de una corrida en curso: terminado, conversando o en cola. */
export function avanceDeEscenario(
  e: PruebasEscenarioInforme,
  k: number,
): { label: string; tono: Tono } {
  const hechos = e.intentos.length;
  if (hechos >= k) return { label: t("Finished"), tono: "success" };
  if (hechos > 0)
    return {
      label: t("On repetition {number} of {number2}", { number: formatNumber(hechos + 1), number2: formatNumber(k) }),
      tono: "info",
    };
  return { label: t("Queued"), tono: "neutral" };
}

/** El texto del botón de la lista: «Probar 8 aprobados» / «Probar 1 aprobado». */
export function textoDeProbar(aprobados: number): string {
  return aprobados === 1
    ? t("Test 1 approved")
    : t("Test {number} approved", { number: formatNumber(aprobados) });
}

/** Tope de escenarios por corrida del servidor (`demasiados_escenarios`). */
export const MAX_ESCENARIOS_POR_CORRIDA = 20;

/** Criterios, una por línea, a lista (sin vacíos ni repetidos). */
export function criteriosDeTexto(texto: string): string[] {
  const vistos = new Set<string>();
  const lista: string[] = [];
  for (const linea of texto.split("\n")) {
    const limpia = linea.trim();
    if (limpia && !vistos.has(limpia)) {
      vistos.add(limpia);
      lista.push(limpia);
    }
  }
  return lista;
}

/** Una ruta del diff (`guardrails[2]`) en palabras. */
export function rutaEnPalabras(ruta: string): string {
  if (ruta.startsWith("guardrails")) return t("Agent rules");
  if (ruta.startsWith("respuestas") || ruta.startsWith("responses"))
    return t("Agent replies");
  return t("Agent draft");
}

/** Valor de un cambio del diff para mostrarlo: texto tal cual, el resto en JSON legible. */
export function valorDeCambio(valor: unknown): string {
  if (valor === null || valor === undefined) return "—";
  if (typeof valor === "string") return valor;
  return JSON.stringify(valor, null, 2);
}
