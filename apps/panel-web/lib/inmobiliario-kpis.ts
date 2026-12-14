import type { components } from "@/lib/api/schema";
import { formatCop } from "@/lib/format";

/** Tipos de los KPIs de la vertical (HU-INMO-26), derivados del OpenAPI. */
type S = components["schemas"];
export type TableroKpis = S["InmoKpisTableroOut"];
export type KpiInmo = S["InmoKpiOut"];
export type PasoEmbudo = S["InmoPasoEmbudoOut"];

const MES = /^(\d{4})-(0[1-9]|1[0-2])$/;

/** `2026-10` desplazado `delta` meses (−1 = el anterior); `null` si el texto no es un mes. */
export function mesDesplazado(mes: string, delta: number): string | null {
  const m = MES.exec(mes);
  if (!m) return null;
  const total = Number(m[1]) * 12 + (Number(m[2]) - 1) + delta;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, "0")}`;
}

/** «octubre de 2026» a partir de `2026-10`. */
export function mesEnPalabras(mes: string): string {
  const m = MES.exec(mes);
  if (!m) return mes;
  return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, 1)).toLocaleDateString("es-CO", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** El valor de un KPI tal como se lee: «—» sin base, porcentaje, cantidad o pesos. */
export function valorKpi(k: Pick<KpiInmo, "valor" | "unidad">): string {
  if (k.valor === null || k.valor === undefined) return "—";
  if (k.unidad === "pct") return `${k.valor.toLocaleString("es-CO", { maximumFractionDigits: 1 })} %`;
  if (k.unidad === "money") return formatCop(k.valor);
  return k.valor.toLocaleString("es-CO");
}

/** Una cifra suelta del detalle: «—» si no hay. */
export function cifra(n: number | null | undefined, sufijo = ""): string {
  return n === null || n === undefined ? "—" : `${n.toLocaleString("es-CO", { maximumFractionDigits: 1 })}${sufijo}`;
}

export const ETAPAS_EMBUDO: Record<string, string> = {
  nuevo: "Nuevo",
  contactado: "Contactado",
  visita: "Visita",
  oferta: "Oferta",
  separado: "Separado",
  cerrado_ganado: "Cerrado ganado",
};

/** El detalle de cada KPI como líneas «etiqueta: cifra» (las claves son las del API). */
export function lineasDeDetalle(k: KpiInmo): [string, string][] {
  const d = k.detalle as Record<string, number | null | undefined>;
  switch (k.id) {
    case "consulta_visita":
      return [["Perfiles del mes", cifra(d.perfiles)], ["Con visita agendada", cifra(d.con_visita)], ["Aún en ventana de 30 días", cifra(d.ventana_abierta)]];
    case "busquedas_sin_resultado":
      return [["Búsquedas", cifra(d.busquedas)], ["Sin resultado", cifra(d.sin_resultado)], ["Con filtros relajados", cifra(d.relajadas)], ["Rescatadas al relajar", cifra(d.rescatadas)]];
    case "precision":
      return [["Mostradas", cifra(d.mostradas)], ["Con interés o visita", cifra(d.positivas)], ["Visitas calificadas 4 o 5", `${cifra(d.visitas_4_o_5)} de ${cifra(d.visitas_calificadas)}`]];
    case "asistencia":
      return [["Agendadas", cifra(d.agendadas)], ["Realizadas", cifra(d.realizadas)], ["No asistió", `${cifra(d.no_asistio)} (${cifra(d.no_show_pct, " %")})`]];
    case "recaudo_a_tiempo":
      return [["Cargos exigibles", cifra(d.cargos)], ["A tiempo", cifra(d.a_tiempo)], ["Tarde", cifra(d.tarde)], ["Sin pagar", cifra(d.sin_pagar)]];
    case "mora":
      return [
        ["Contratos en mora", `${cifra(d.contratos_en_mora)} de ${cifra(d.contratos_vigentes)}`],
        ["Días de mora (promedio · máximo)", `${cifra(d.dias_promedio)} · ${cifra(d.dias_maximo)}`],
      ];
    case "captaciones":
      return [["Recibidas", cifra(d.recibidas)], ["Rechazadas", cifra(d.rechazadas)], ["Horas de validación (mediana)", cifra(d.mediana_horas_validacion)]];
    default:
      return [];
  }
}

/** Tono del valor: la mora y las búsquedas sin resultado son malas cuando suben. */
export function tonoKpi(k: Pick<KpiInmo, "id" | "valor">): "default" | "danger" {
  return k.id === "mora" && (k.valor ?? 0) > 0 ? "danger" : "default";
}
