import { pct as signoPct } from "@/lib/i18n";
import type { components } from "@/lib/api/schema";
import { formatCop } from "@/lib/format";
import { localeTag, localized, t } from "@/lib/i18n";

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
  return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, 1)).toLocaleDateString(localeTag(), {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** El valor de un KPI tal como se lee: «—» sin base, porcentaje, cantidad o pesos. */
export function valorKpi(k: Pick<KpiInmo, "valor" | "unidad">): string {
  if (k.valor === null || k.valor === undefined) return "—";
  if (k.unidad === "pct") return `${k.valor.toLocaleString(localeTag(), { maximumFractionDigits: 1 })}${signoPct()}`;
  if (k.unidad === "money") return formatCop(k.valor);
  return k.valor.toLocaleString(localeTag());
}

/** Una cifra suelta del detalle: «—» si no hay. */
export function cifra(n: number | null | undefined, sufijo = ""): string {
  return n === null || n === undefined ? "—" : `${n.toLocaleString(localeTag(), { maximumFractionDigits: 1 })}${sufijo}`;
}

export const ETAPAS_EMBUDO: Record<string, string> = localized(() => ({
  nuevo: t("New"),
  contactado: t("Contacted"),
  visita: t("Visit"),
  oferta: t("Offer"),
  separado: t("Reserved||separado"),
  cerrado_ganado: t("Closed won"),
}));

/** El detalle de cada KPI como líneas «etiqueta: cifra» (las claves son las del API). */
export function lineasDeDetalle(k: KpiInmo): [string, string][] {
  const d = k.detalle as Record<string, number | null | undefined>;
  switch (k.id) {
    case "consulta_visita":
      return [[t("Profiles this month"), cifra(d.perfiles)], [t("With a visit booked"), cifra(d.con_visita)], [t("Still within the 30-day window"), cifra(d.ventana_abierta)]];
    case "busquedas_sin_resultado":
      return [[t("Searches"), cifra(d.busquedas)], [t("No results"), cifra(d.sin_resultado)], [t("With relaxed filters"), cifra(d.relajadas)], [t("Recovered by relaxing"), cifra(d.rescatadas)]];
    case "precision":
      return [[t("Shown"), cifra(d.mostradas)], [t("With interest or a visit"), cifra(d.positivas)], [t("Visits rated 4 or 5"), t("{cifra} of {cifra2}", { cifra: cifra(d.visitas_4_o_5), cifra2: cifra(d.visitas_calificadas) })]];
    case "asistencia":
      return [[t("Booked||agendadas"), cifra(d.agendadas)], [t("Completed||realizadas"), cifra(d.realizadas)], [t("No-show||asistio"), `${cifra(d.no_asistio)} (${cifra(d.no_show_pct, " %")})`]];
    case "recaudo_a_tiempo":
      return [[t("Charges due"), cifra(d.cargos)], ["A tiempo", cifra(d.a_tiempo)], [t("Afternoon"), cifra(d.tarde)], [t("Unpaid"), cifra(d.sin_pagar)]];
    case "mora":
      return [
        [t("Contracts past due"), t("{cifra} of {cifra2}", { cifra: cifra(d.contratos_en_mora), cifra2: cifra(d.contratos_vigentes) })],
        [t("Days past due (average · maximum)"), `${cifra(d.dias_promedio)} · ${cifra(d.dias_maximo)}`],
      ];
    case "captaciones":
      return [[t("Received||recibidas"), cifra(d.recibidas)], [t("Rejected||rechazadas"), cifra(d.rechazadas)], [t("Validation hours (median)"), cifra(d.mediana_horas_validacion)]];
    default:
      return [];
  }
}

/** Tono del valor: la mora y las búsquedas sin resultado son malas cuando suben. */
export function tonoKpi(k: Pick<KpiInmo, "id" | "valor">): "default" | "danger" {
  return k.id === "mora" && (k.valor ?? 0) > 0 ? "danger" : "default";
}
