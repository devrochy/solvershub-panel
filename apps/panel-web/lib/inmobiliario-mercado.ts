import type { components } from "@/lib/api/schema";
import { formatCop } from "@/lib/format";

/** Tipos de Mercado e inventario (HU-INMO-41), derivados del OpenAPI. */
type S = components["schemas"];
export type Mercado = S["InmoMercadoOut"];
export type GrupoMercado = S["InmoGrupoMercadoOut"];
export type PuntoMes = S["InmoPuntoMesOut"];
export type Estancados = S["InmoEstancadosOut"];
export type Estancado = S["InmoEstancadoOut"];
export type AdvertenciaFila = S["AdvertenciaFilaOut"];

export const OPERACIONES_MERCADO = [
  { value: "venta", label: "Venta" },
  { value: "arriendo", label: "Arriendo" },
] as const;
export const MESES_OPCIONES = [3, 6, 12] as const;

/** Precio por m² en pesos: «4.200.000». `null` → «—». */
export function m2(valor: number | null | undefined): string {
  return valor === null || valor === undefined ? "—" : formatCop(valor);
}

export function dias(valor: number | null | undefined): string {
  return valor === null || valor === undefined ? "—" : `${Math.round(valor).toLocaleString("es-CO")} d`;
}

/** «+3,5 %» / «−2 %» / «—» sin dos meses con dato. */
export function variacion(pct: number | null | undefined): string {
  if (pct === null || pct === undefined) return "—";
  const signo = pct > 0 ? "+" : pct < 0 ? "−" : "";
  return `${signo}${Math.abs(pct).toLocaleString("es-CO", { maximumFractionDigits: 1 })} %`;
}

/** «2026-10» → «oct 26». */
export function mesCorto(mes: string): string {
  const m = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(mes);
  if (!m) return mes;
  const nombre = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, 1)).toLocaleDateString("es-CO", { month: "short", timeZone: "UTC" });
  return `${nombre.replace(".", "")} ${m[1].slice(2)}`;
}

export const POSICION_CMA: Record<string, { label: string; tono: "danger" | "success" | "info" }> = {
  por_encima: { label: "Por encima del rango", tono: "danger" },
  dentro: { label: "Dentro del rango", tono: "success" },
  por_debajo: { label: "Por debajo del rango", tono: "info" },
};

/** Etiqueta de un grupo en el gráfico. */
export function nombreDeGrupo(g: Pick<GrupoMercado, "zona" | "tipo">): string {
  return `${g.zona} · ${g.tipo}`;
}

export function claveDeGrupo(g: Pick<GrupoMercado, "zona" | "operacion" | "tipo">): string {
  return `${g.operacion}|${g.zona}|${g.tipo}`;
}

/** Hasta 4 grupos con más inmuebles (los que el gráfico puede distinguir) y sus datos por mes. */
export function seriesDelGrafico(grupos: readonly GrupoMercado[], meses: readonly string[]) {
  const top = [...grupos].filter((g) => g.tendencia.some((p) => p.mediana_publicado_m2 !== null)).sort((a, b) => b.n_inmuebles - a.n_inmuebles).slice(0, 4);
  const series = top.map((g) => ({ key: claveDeGrupo(g), label: nombreDeGrupo(g) }));
  const data = meses.map((mes) => ({
    x: mes,
    values: Object.fromEntries(top.map((g) => [claveDeGrupo(g), g.tendencia.find((p) => p.mes === mes)?.mediana_publicado_m2 ?? null])),
  }));
  return { series, data };
}
