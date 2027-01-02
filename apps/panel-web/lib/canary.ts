/**
 * Prueba con una parte de los clientes (canary, HU-AOS-32): lógica pura del bloque de la prueba en
 * Versiones. Cómo va la muestra, la comparación entre la versión actual y la nueva, el veredicto y
 * por qué todavía no se puede publicar, en lenguaje claro.
 */
import { pct as signoPct } from "@/lib/i18n";
import type { CanaryLane, CanaryState } from "@/lib/api/types";
import { formatDate, formatLatency, formatUsd } from "@/lib/format";
import { joinList, localeTag, localized, t } from "@/lib/i18n";

/** Límites del porcentaje (iguales a la API: 1 a 50). */
export const PORCENTAJE_MIN = 1;
export const PORCENTAJE_MAX = 50;
export const PORCENTAJE_SUGERIDO = 10;

export function porcentajeValido(n: number): boolean {
  return Number.isInteger(n) && n >= PORCENTAJE_MIN && n <= PORCENTAJE_MAX;
}

/** Qué significa el porcentaje para el dueño. */
export function textoPorcentaje(percent: number): string {
  return (
    t("This version handles {percent} out of every 100 new conversations; the rest stay with the current one. Each conversation keeps the version it got until it ends.", { percent })
  );
}

export const TEXTO_PROBAR =
  () => t("If it does worse than the current one, it's withdrawn automatically and we'll let you know. Once it has enough conversations, you can publish it for everyone.");

export type Tono = "info" | "success" | "danger";

export interface EstadoDePrueba {
  titulo: string;
  tono: Tono;
  detalle: string;
}

const MOTIVO: Record<string, string> = localized(() => ({
  escalamiento: t("hands off more conversations to a person"),
  completitud: t("finishes fewer tasks"),
}));

const ADVERTENCIA: Record<string, string> = localized(() => ({
  costo: t("It costs quite a bit more per conversation than the current version."),
  lentitud: t("It replies quite a bit slower than the current version."),
}));

function lista(cosas: string[]): string {
  if (cosas.length <= 1) return cosas.join("");
  return joinList(cosas);
}

/** El estado de la prueba como lo lee el dueño. La señal dura manda sobre el veredicto. */
export function estadoDePrueba(e: CanaryState): EstadoDePrueba {
  if (e.senal_dura.activa) {
    return {
      titulo: t("It's failing several customers"),
      tono: "danger",
      detalle: t("Several replies from this version reached the customer wrong. It will be withdrawn automatically in a few minutes."),
    };
  }
  if (e.veredicto === "peor") {
    const motivos = e.motivos.map((m) => MOTIVO[m] ?? m);
    return {
      titulo: t("Doing worse than the current one"),
      tono: "danger",
      detalle: motivos.length
        ? t("Compared with the current version, {lista}. It can't be published: it will be withdrawn automatically.", { lista: lista(motivos) })
        : t("It can't be published: it will be withdrawn automatically."),
    };
  }
  if (e.veredicto === "listo") {
    return {
      titulo: t("Doing well"),
      tono: "success",
      detalle: t("It handles conversations at least as well as the current version. You can now publish it for everyone."),
    };
  }
  return {
    titulo: t("Collecting conversations"),
    tono: "info",
    detalle: e.puede_publicar
      ? t("{dias_manual} days have passed without enough conversations: you can publish it anyway, without the full comparison.", { dias_manual: e.dias_manual })
      : t("There aren't enough conversations yet to compare it with the current version."),
  };
}

/** Avisos de costo y lentitud: no frenan la publicación. El de costo solo a quien ve los costos. */
export function advertenciasDePrueba(e: CanaryState): string[] {
  return e.advertencias.filter((a) => a !== "costo" || e.costos_visibles).map((a) => ADVERTENCIA[a] ?? a);
}

/** Por qué no se puede publicar todavía (`null` si se puede). */
export function motivoNoPublicar(e: CanaryState): string | null {
  switch (e.motivo_no_publicar) {
    case null:
    case undefined:
      return null;
    case "senal_dura":
      return t("Several replies reached the customer wrong: it can't be published.");
    case "peor":
      return t("It does worse than the current version: it can't be published.");
    case "sin_muestra":
      return t("You can publish it once it reaches {umbral_conversaciones} conversations and {umbral_horas} hours of testing, or from {date} even if it doesn't.", { umbral_conversaciones: e.umbral_conversaciones, umbral_horas: e.umbral_horas, date: formatDate(e.publicable_desde) });
    default:
      return t("It can't be published yet.");
  }
}

export interface Muestra {
  conversaciones: number;
  umbralConversaciones: number;
  horas: number;
  umbralHoras: number;
  texto: string;
}

/** Cuánto lleva la muestra frente a lo que pide la comparación. */
export function muestraDePrueba(e: CanaryState): Muestra {
  const conversaciones = e.canary.conversaciones;
  const horas = Math.floor(e.horas);
  return {
    conversaciones,
    umbralConversaciones: e.umbral_conversaciones,
    horas,
    umbralHoras: e.umbral_horas,
    texto:
      t("{min} of {umbral_conversaciones} conversations · {min2} of {umbral_horas} hours", { min: Math.min(conversaciones, e.umbral_conversaciones), umbral_conversaciones: e.umbral_conversaciones, min2: Math.min(horas, e.umbral_horas), umbral_horas: e.umbral_horas }),
  };
}

const PCT = localized(() => new Intl.NumberFormat(localeTag(), { style: "percent", maximumFractionDigits: 1 }));
const PP = localized(() => new Intl.NumberFormat(localeTag(), { maximumFractionDigits: 1, signDisplay: "exceptZero" }));

export interface Fila {
  metrica: string;
  actual: string;
  nueva: string;
  /** Diferencia de la nueva frente a la actual; `null` sin datos para comparar. */
  diferencia: string | null;
  /** ¿La diferencia es a peor? (para el tono, siempre acompañado del texto). */
  peor: boolean;
}

function tasa(v: number | null | undefined): string {
  return v == null ? "—" : PCT.format(v);
}

/** Diferencia en puntos porcentuales; `menosEsMejor` decide qué lado es peor. */
function puntos(actual: number | null | undefined, nueva: number | null | undefined, menosEsMejor: boolean) {
  if (actual == null || nueva == null) return { diferencia: null, peor: false };
  const pp = (nueva - actual) * 100;
  return { diferencia: `${PP.format(pp)} pp`, peor: menosEsMejor ? pp > 0 : pp < 0 };
}

/** Diferencia relativa (costo y tiempo: menos es mejor). */
function relativa(actual: number | null | undefined, nueva: number | null | undefined) {
  if (!actual || nueva == null) return { diferencia: null, peor: false };
  const r = (nueva - actual) / actual;
  return { diferencia: `${PP.format(r * 100)}${signoPct()}`, peor: r > 0 };
}

/** La tabla comparativa: actual (carril estable) contra nueva (carril de prueba). */
export function filasDeComparacion(e: CanaryState): Fila[] {
  const a: CanaryLane = e.estable;
  const n: CanaryLane = e.canary;
  const filas: Fila[] = [
    {
      metrica: t("Conversations"),
      actual: String(a.conversaciones),
      nueva: String(n.conversaciones),
      diferencia: null,
      peor: false,
    },
    { metrica: t("Handed off to a person||pasan"), actual: tasa(a.escalamiento), nueva: tasa(n.escalamiento), ...puntos(a.escalamiento, n.escalamiento, true) },
    { metrica: t("Completed tasks"), actual: tasa(a.completitud), nueva: tasa(n.completitud), ...puntos(a.completitud, n.completitud, false) },
  ];
  if (e.costos_visibles) {
    filas.push({
      metrica: t("Cost per conversation"),
      actual: a.costo_por_conversacion_usd == null ? "—" : formatUsd(a.costo_por_conversacion_usd),
      nueva: n.costo_por_conversacion_usd == null ? "—" : formatUsd(n.costo_por_conversacion_usd),
      ...relativa(a.costo_por_conversacion_usd, n.costo_por_conversacion_usd),
    });
  }
  filas.push({
    metrica: t("Response time (95% of the time)"),
    actual: a.p95_ms == null ? "—" : formatLatency(a.p95_ms),
    nueva: n.p95_ms == null ? "—" : formatLatency(n.p95_ms),
    ...relativa(a.p95_ms, n.p95_ms),
  });
  return filas;
}

/** Respuestas que llegaron mal al cliente (señal dura), frente a la versión actual. */
export function textoSenalDura(e: CanaryState): string | null {
  const s = e.senal_dura;
  if (s.evaluadas === 0) return null;
  const actual = s.tasa_estable == null ? "" : ` (${t("current one: {tasa}", { tasa: tasa(s.tasa_estable) })})`;
  return t("Replies that reached the customer wrong: {llegaron_mal} of {evaluadas}{actual}.", { llegaron_mal: s.llegaron_mal, evaluadas: s.evaluadas, actual });
}
