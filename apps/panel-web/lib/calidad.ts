/**
 * Calidad del asistente (HU-AOS-29): lógica pura del tablero de fiabilidad. Filtros (período y
 * conexión), porcentajes legibles y nombres de lo que devuelve `/admin/reliability`, `/admin/usage`
 * y `/admin/evals/runs`.
 */

import { pct as signoPct } from "@/lib/i18n";
import { diasValidos, puedeEscribirConocimiento } from "@/lib/agentes";
import { localeTag, localized, t } from "@/lib/i18n";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type FiltrosDeCalidad = { dias: number; conexion: string | null };

export function filtrosDeCalidad(sp: Record<string, string | undefined>): FiltrosDeCalidad {
  return { dias: diasValidos(sp.dias), conexion: sp.conexion && UUID.test(sp.conexion) ? sp.conexion : null };
}

/** Query de la API: ventana (`desde`) y conexión. */
export function queryDeCalidad(f: FiltrosDeCalidad, ahora: Date = new Date()): string {
  const qs = new URLSearchParams();
  qs.set("desde", new Date(ahora.getTime() - f.dias * 86_400_000).toISOString());
  if (f.conexion) qs.set("connection_id", f.conexion);
  return qs.toString();
}

/** Fracción de 0 a 1 en porcentaje con un decimal; `null` («sin datos suficientes») es «—». */
export function porcentaje(fraccion: number | null | undefined): string {
  if (fraccion === null || fraccion === undefined) return "—";
  return `${(Math.round(fraccion * 1000) / 10).toLocaleString(localeTag())}${signoPct()}`;
}

/** «1 turno» / «3 turnos»: el número con su palabra en singular o plural. */
export function cuenta(n: number, uno: string, varios: string): string {
  return `${n.toLocaleString(localeTag())} ${n === 1 ? uno : varios}`;
}

/** Latencia en segundos legibles. */
export function segundos(ms: number | null | undefined): string {
  if (ms === null || ms === undefined) return "—";
  return ms < 1000 ? `${ms} ms` : `${(Math.round(ms / 100) / 10).toLocaleString(localeTag())} s`;
}

const RECHAZOS: Record<string, string> = localized(() => ({
  links_sin_respaldo: t("Unsupported links"),
  monto_sin_evidencia: t("Unsupported amounts"),
  status_sin_evidencia: t("Unsupported statuses"),
  referencia_sin_evidencia: t("Unsupported references"),
  verificador: t("The verifier failed"),
}));

/** Nombre legible de un tipo de rechazo del verificador; los desconocidos, con su clave. */
export function tipoDeRechazo(kind: string): string {
  return RECHAZOS[kind] ?? kind.replaceAll("_", " ").replace(/^./, (c) => c.toUpperCase());
}

const MODOS: Record<string, string> = localized(() => ({
  query: t("Query"),
  delegate: t("Delegation"),
  handoff: t("Conversation handoff"),
  broadcast: t("Broadcast"),
  collaborate: t("Collaboration"),
}));

export function modoA2A(modo: string | null | undefined): string {
  return modo ? (MODOS[modo] ?? modo) : "—";
}

const ORIGENES: Record<string, string> = localized(() => ({ gate: t("Before publishing"), manual: "Manual", nightly: t("Nightly") }));

export function origenDeCorrida(origen: string): string {
  return ORIGENES[origen] ?? origen;
}

/** ¿Puede marcar falsos positivos? Escritura en `agents` (o master), igual que el conocimiento. */
export const puedeMarcar = puedeEscribirConocimiento;

/** Rapidez en palabras (AGT-14): el p95 dicho como «9 de cada 10 en menos de 2,1 s». */
export function rapidez(ms: number | null | undefined): string {
  if (ms === null || ms === undefined) return "—";
  return t("9 out of 10 in under {segundos}", { segundos: segundos(ms) });
}

/** Conexión de cada instancia de agente (una por conexión), para decir «Ventas · Chat de la tienda». */
export function conexionPorInstancia(
  conexiones: { label: string; agents: { instance_id: string }[]; coordinator?: { instance_id: string } | null }[],
): Map<string, string> {
  const mapa = new Map<string, string>();
  for (const c of conexiones) {
    for (const a of [...c.agents, ...(c.coordinator ? [c.coordinator] : [])]) mapa.set(a.instance_id, c.label.trim());
  }
  return mapa;
}
