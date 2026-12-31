import type { components } from "@/lib/api/schema";
import { localized, t } from "@/lib/i18n";

/** Gestores en campo (HU-COB-11): última posición de hoy de cada gestor y su estado. */
export type GestorEnCampo = components["schemas"]["CollectorLive"];
export type EstadoEnCampo = GestorEnCampo["estado"];

/** La APK reporta cada 30 s: el panel consulta al mismo ritmo, solo con la pestaña visible. */
export const INTERVALO_EN_CAMPO_MS = 30_000;

export const ETIQUETA_ESTADO: Record<EstadoEnCampo, string> = localized(() => ({
  en_linea: t("Online"),
  sin_senal: t("No signal"),
  sin_jornada: t("No shift"),
}));

/** Verde si reporta; gris si dejó de reportar. Sin jornada no se pinta en el mapa. */
export const COLOR_ESTADO: Record<EstadoEnCampo, string> = {
  en_linea: "#16a34a",
  sin_senal: "#94a3b8",
  sin_jornada: "#94a3b8",
};

const ORDEN_ESTADO: Record<EstadoEnCampo, number> = { en_linea: 0, sin_senal: 1, sin_jornada: 2 };

export type GestorEnElMapa = GestorEnCampo & { lat: number; lng: number };

/** Los que van al mapa: con la jornada abierta y una posición de hoy. */
export function enElMapa(gestores: GestorEnCampo[]): GestorEnElMapa[] {
  return gestores.filter(
    (g): g is GestorEnElMapa => g.estado !== "sin_jornada" && typeof g.lat === "number" && typeof g.lng === "number",
  );
}

/** Primero los que están en línea, luego sin señal y al final sin jornada; dentro, por nombre. */
export function ordenarEquipo(gestores: GestorEnCampo[]): GestorEnCampo[] {
  return [...gestores].sort(
    (a, b) => ORDEN_ESTADO[a.estado] - ORDEN_ESTADO[b.estado] || a.nombre.localeCompare(b.nombre, "es"),
  );
}

/** «2 en línea · 1 sin señal · 3 sin jornada», omitiendo los grupos vacíos. */
export function resumenDelEquipo(gestores: GestorEnCampo[]): string {
  if (gestores.length === 0) return t("No active collectors");
  const cuenta = (e: EstadoEnCampo) => gestores.filter((g) => g.estado === e).length;
  const partes = (["en_linea", "sin_senal", "sin_jornada"] as const)
    .map((e) => [cuenta(e), ETIQUETA_ESTADO[e].toLowerCase()] as const)
    .filter(([n]) => n > 0)
    .map(([n, texto]) => `${n} ${texto}`);
  return partes.join(" · ");
}

/** «hace un momento», «hace 7 min», «hace 2 h 5 min». Un reloj adelantado nunca da negativo. */
export function haceCuanto(reportadoEn: string | null | undefined, ahora: Date): string | null {
  if (!reportadoEn) return null;
  const minutos = Math.max(0, Math.floor((ahora.getTime() - new Date(reportadoEn).getTime()) / 60_000));
  if (minutos < 1) return t("a moment ago");
  if (minutos < 60) return t("{minutos} min ago||hace-min", { minutos });
  const horas = Math.floor(minutos / 60);
  const resto = minutos % 60;
  return resto > 0 ? t("{horas} h {resto} min ago", { horas, resto }) : t("{horas} h ago", { horas });
}

/** Iniciales para el pin: «Juana Isabel» → «JI»; un solo nombre → sus dos primeras letras. */
export function iniciales(nombre: string): string {
  const palabras = nombre.trim().split(/\s+/).filter(Boolean);
  if (palabras.length === 0) return "?";
  if (palabras.length === 1) return palabras[0]!.slice(0, 2).toUpperCase();
  return (palabras[0]![0]! + palabras[1]![0]!).toUpperCase();
}
