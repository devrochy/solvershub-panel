/**
 * Costos técnicos en palabras (CYP-09 y 10): las categorías de Meta en español, el país con su nombre y
 * las conversaciones por cuándo fueron, no por su id.
 */

import { ZONA_POR_DEFECTO } from "@/lib/fechas";
import { localeTag, localized, t } from "@/lib/i18n";

const CATEGORIA: Record<string, string> = localized(() => ({
  marketing: "Marketing",
  utility: t("Utility (notices and confirmations)"),
  service: t("Service (replies within 24 h)"),
  authentication: t("Authentication (codes)"),
  authentication_international: t("International authentication"),
  marketing_lite: t("Marketing lite"),
}));

export function categoriaDeMeta(categoria: string): string {
  return CATEGORIA[categoria.toLowerCase()] ?? `${categoria.charAt(0).toUpperCase()}${categoria.slice(1).replace(/_/g, " ")}`;
}

const PAISES = localized(() => new Intl.DisplayNames([localeTag()], { type: "region" }));

/** «CO» → «Colombia»; lo que no es un código de país se deja tal cual. */
export function paisDeMeta(codigo: string): string {
  if (!/^[A-Za-z]{2}$/.test(codigo)) return codigo || t("No country");
  try {
    return PAISES.of(codigo.toUpperCase()) ?? codigo;
  } catch {
    return codigo;
  }
}

/** «Conversación de hoy», «Conversación de ayer», «Hace 3 días», «7 de nov.». */
export function cuandoFueCosto(valor: string | null | undefined, ahora: Date = new Date()): string {
  if (!valor) return t("Conversation without a date");
  const f = new Date(valor);
  if (Number.isNaN(f.getTime())) return t("Conversation without a date");
  const dia = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const dias = Math.round((dia(ahora) - dia(f)) / 86_400_000);
  if (dias <= 0) return t("Today's conversation");
  if (dias === 1) return t("Yesterday's conversation");
  if (dias < 7) return t("{dias} days ago", { dias });
  return t("Conversation from {f}", { f: new Intl.DateTimeFormat(localeTag(), {
    day: "numeric",
    month: "short",
    timeZone: ZONA_POR_DEFECTO,
  }).format(f) });
}
