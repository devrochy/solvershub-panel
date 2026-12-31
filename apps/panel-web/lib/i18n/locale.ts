/** Idiomas de la interfaz. Sin dependencias: lo leen el middleware, la instrumentación y el navegador. */
export const LOCALES = ["en", "es"] as const;
export type Locale = (typeof LOCALES)[number];

/** Inglés por defecto; el español lo elige cada persona en el selector. */
export const DEFAULT_LOCALE: Locale = "en";

export const LOCALE_COOKIE = "sh_locale";

/** Un año: es una preferencia, no un dato de sesión. */
export const LOCALE_MAX_AGE = 60 * 60 * 24 * 365;

export function normalizeLocale(valor: string | null | undefined): Locale {
  return valor === "es" ? "es" : DEFAULT_LOCALE;
}

export function localeFromCookies(cabecera: string | null | undefined): Locale {
  const m = /(?:^|;\s*)sh_locale=([^;]*)/.exec(cabecera ?? "");
  return normalizeLocale(m?.[1]);
}
