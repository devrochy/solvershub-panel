/** Estado de la geocodificación de un cliente de cobranza (HU-COB-01, SPEC-56). */
export const ETIQUETA_GEO: Record<string, string> = {
  sin_direccion: "sin dirección",
  pendiente: "pendiente de ubicar",
  ubicado: "ubicado en el mapa",
  sin_ubicar: "no se encontró la dirección",
  manual: "fijada a mano",
};

/** El cliente entra a la ruta solo si tiene coordenadas. */
export function entraEnLaRuta(geoEstado: string | undefined): boolean {
  return geoEstado === "ubicado" || geoEstado === "manual";
}

export type PlanDeRuta = {
  orden?: string[];
  distancia_km?: number;
  tiempo_min?: number;
  sin_ubicar?: string[];
};

/** Mensaje tras optimizar: sin ubicados no es un error, se explica qué falta. */
export function mensajeDeRuta(plan: PlanDeRuta): { exito?: string; aviso?: string } {
  const sinUbicar = plan.sin_ubicar?.length ?? 0;
  const pendientes =
    sinUbicar > 0
      ? `${sinUbicar} cliente${sinUbicar === 1 ? "" : "s"} sin ubicación quedaron fuera: agrega su dirección para incluirlos.`
      : undefined;
  if (!plan.orden || plan.orden.length === 0) {
    return {
      aviso: pendientes
        ? `Todavía no hay clientes con ubicación para armar la ruta. ${pendientes}`
        : "No hay clientes por visitar hoy en esta cartera.",
    };
  }
  return {
    exito: `Ruta optimizada: ${plan.distancia_km ?? 0} km · ${plan.tiempo_min ?? 0} min.${pendientes ? ` ${pendientes}` : ""}`,
  };
}
