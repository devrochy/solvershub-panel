/** Check-in del gestor al registrar una visita (HU-COB-03, SPEC-56). */
export const ETIQUETA_ZONA: Record<string, string> = {
  en_zona: "en zona",
  fuera_de_zona: "fuera de zona",
  sin_posicion: "sin posición",
  sin_referencia: "cliente sin ubicación",
};

/** «a 1,1 km» desde los 1000 m; por debajo, metros enteros. */
export function textoDeDistancia(metros: number | null | undefined): string {
  if (metros == null) return "—";
  if (metros >= 1000) return `${(metros / 1000).toLocaleString("es-CO", { maximumFractionDigits: 1 })} km`;
  return `${Math.round(metros)} m`;
}

export type ResumenDeCheckins = { fuera_de_zona: number; sin_posicion: number; total: number; radio_m: number };

/** Frase corta para el encabezado de la sección. */
export function resumenDeCheckins(r: ResumenDeCheckins): string {
  if (r.total === 0) return "Sin visitas en los últimos 30 días.";
  const partes = [
    r.fuera_de_zona === 0
      ? "Ninguna visita fuera de zona"
      : `${r.fuera_de_zona} visita${r.fuera_de_zona === 1 ? "" : "s"} fuera de zona`,
    `de ${r.total} en 30 días`,
    `radio de ${r.radio_m} m`,
  ];
  if (r.sin_posicion > 0) partes.push(`${r.sin_posicion} sin posición`);
  return partes.join(" · ");
}
