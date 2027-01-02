import { localized, t } from "@/lib/i18n";

/** Estado de la geocodificación de un cliente de cobranza (HU-COB-01, SPEC-56). */
export const ETIQUETA_GEO: Record<string, string> = localized(() => ({
  sin_direccion: t("no address"),
  pendiente: t("not yet located"),
  ubicado: t("located on the map"),
  sin_ubicar: t("address not found"),
  manual: t("set by hand"),
}));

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
      ? (sinUbicar === 1 ? t("{sinUbicar} customer without a location was left out: add their address to include them.", { sinUbicar }) : t("{sinUbicar} customers without a location were left out: add their address to include them.", { sinUbicar }))
      : undefined;
  if (!plan.orden || plan.orden.length === 0) {
    return {
      aviso: pendientes
        ? t("There are no customers with a location yet to build the route. {pendientes}", { pendientes })
        : t("There are no customers to visit today in this portfolio."),
    };
  }
  return {
    exito: t("Optimized route: {distancia_km} km · {tiempo_min} min.{value}", { distancia_km: plan.distancia_km ?? 0, tiempo_min: plan.tiempo_min ?? 0, value: pendientes ? ` ${pendientes}` : "" }),
  };
}

export type ResultadoDeUbicar = { ubicados?: number; sin_ubicar?: number; pendientes?: number };

/** Mensaje tras «Ubicar clientes pendientes». */
export function mensajeDeUbicar(r: ResultadoDeUbicar): string {
  const ubicados = r.ubicados ?? 0;
  const noEncontrados = r.sin_ubicar ?? 0;
  const pendientes = r.pendientes ?? 0;
  if (ubicados === 0 && noEncontrados === 0 && pendientes === 0) {
    return t("There are no customers waiting to be located.");
  }
  const partes = [(ubicados === 1 ? t("{ubicados} located", { ubicados }) : t("{ubicados} located||ubicados", { ubicados }))];
  if (noEncontrados > 0) partes.push(t("{noEncontrados} with address not found", { noEncontrados }));
  if (pendientes > 0) partes.push(pendientes === 1 ? t("{pendientes} pending: try again later", { pendientes }) : t("{pendientes} pending: try again later||pendientes", { pendientes }));
  return `${partes.join(", ")}.`;
}
