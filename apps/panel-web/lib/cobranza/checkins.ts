import { localeTag, localized, t } from "@/lib/i18n";

/** Check-in del gestor al registrar una visita (HU-COB-03, SPEC-56). */
export const ETIQUETA_ZONA: Record<string, string> = localized(() => ({
  en_zona: t("in zone"),
  fuera_de_zona: t("out of zone"),
  sin_posicion: t("no position"),
  sin_referencia: t("customer without location"),
}));

/** «a 1,1 km» desde los 1000 m; por debajo, metros enteros. */
export function textoDeDistancia(metros: number | null | undefined): string {
  if (metros == null) return "—";
  if (metros >= 1000) return `${(metros / 1000).toLocaleString(localeTag(), { maximumFractionDigits: 1 })} km`;
  return `${Math.round(metros)} m`;
}

export type ResumenDeCheckins = { fuera_de_zona: number; sin_posicion: number; total: number; radio_m: number };

/** Frase corta para el encabezado de la sección. */
export function resumenDeCheckins(r: ResumenDeCheckins): string {
  if (r.total === 0) return t("No visits in the last 30 days.");
  const partes = [
    r.fuera_de_zona === 0
      ? t("No visits out of zone")
      : (r.fuera_de_zona === 1 ? t("{fuera_de_zona} visit out of zone", { fuera_de_zona: r.fuera_de_zona }) : t("{fuera_de_zona} visits out of zone", { fuera_de_zona: r.fuera_de_zona })),
    t("of {total} in 30 days", { total: r.total }),
    t("{radio_m} m radius", { radio_m: r.radio_m }),
  ];
  if (r.sin_posicion > 0) partes.push(t("{sin_posicion} with no position", { sin_posicion: r.sin_posicion }));
  return partes.join(" · ");
}
