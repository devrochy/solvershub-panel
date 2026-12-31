import { pct as signoPct } from "@/lib/i18n";
import { localeTag, t as texto } from "@/lib/i18n";

/** Datos del mapa de la ruta del día (HU-COB-04, SPEC-56). */
export const COLORES_TRAYECTO = ["#0ea5e9", "#f97316", "#22c55e", "#a855f7", "#ef4444", "#14b8a6", "#eab308"];

export type ClienteDeRuta = { id: string; cliente: string; lat: number | null; lng: number | null };

export type ParadaDelMapa = {
  id: string;
  cliente: string;
  lat: number;
  lng: number;
  /** Número visible dentro del recorrido completo (1, 2, 3…). */
  orden: number;
  /** Índice del trayecto (0, 1, …) para el color. */
  trayecto: number;
};

export function colorDeTrayecto(indice: number): string {
  return COLORES_TRAYECTO[indice % COLORES_TRAYECTO.length] ?? COLORES_TRAYECTO[0]!;
}

/** Paradas del plan en orden, con su número y trayecto. Se omiten las que ya no tienen ubicación. */
export function paradasDelPlan(trayectos: string[][], clientes: ClienteDeRuta[]): ParadaDelMapa[] {
  const porId = new Map(clientes.map((c) => [c.id, c]));
  const out: ParadaDelMapa[] = [];
  trayectos.forEach((ids, t) => {
    for (const id of ids) {
      const c = porId.get(id);
      if (!c || c.lat == null || c.lng == null) continue;
      out.push({ id, cliente: c.cliente, lat: c.lat, lng: c.lng, orden: out.length + 1, trayecto: t });
    }
  });
  return out;
}

/** Trayectos del plan; un plan anterior a la segmentación llega solo con `orden` y es un trayecto. */
export function trayectosDelPlan(plan: { orden: string[]; trayectos?: string[][] } | null | undefined): string[][] {
  if (!plan) return [];
  if (plan.trayectos && plan.trayectos.length > 0) return plan.trayectos;
  return plan.orden.length > 0 ? [plan.orden] : [];
}

/** Plan contra recorrido real: «Recorriste 9,4 km de 8,1 km planificados (+16 %)». */
export function comparacionConLoReal(planKm: number, realKm: number | null | undefined): string | null {
  if (realKm == null || planKm <= 0) return null;
  const dif = Math.round(((realKm - planKm) / planKm) * 100);
  const f = (n: number) => n.toLocaleString(localeTag(), { maximumFractionDigits: 1 });
  const signo = dif > 0 ? `+${dif}${signoPct()}` : `${dif}${signoPct()}`;
  return texto("Covered {f} km of {f2} planned km ({signo}).", { f: f(realKm), f2: f(planKm), signo });
}
