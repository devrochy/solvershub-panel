/** Idiomas de la interfaz. Sin dependencias: lo leen el middleware, la instrumentación y el navegador. */
export const LOCALES = ["en", "es"] as const;
export type Locale = (typeof LOCALES)[number];

/** El idioma cuando no se sabe nada de la visita. */
export const DEFAULT_LOCALE: Locale = "en";

export const LOCALE_COOKIE = "sh_locale";

/** Un año: es una preferencia, no un dato de sesión. */
export const LOCALE_MAX_AGE = 60 * 60 * 24 * 365;

/** Países donde se habla español (ISO 3166-1). */
const PAISES_EN_ESPANOL = new Set(
  "AR BO CL CO CR CU DO EC ES GQ GT HN MX NI PA PE PR PY SV UY VE".split(" "),
);

const cabecera = (valor: string | string[] | null | undefined) => (Array.isArray(valor) ? valor[0] : valor) ?? "";

export type Visita = {
  cookie?: string | string[] | null;
  /** `CF-IPCountry`: el país de la visita según Cloudflare. */
  pais?: string | string[] | null;
  acepta?: string | string[] | null;
};

/** Lo que la persona eligió en el selector, si eligió. */
export function chosenLocale(cookie: Visita["cookie"]): Locale | undefined {
  const valor = /(?:^|;\s*)sh_locale=(en|es)(?:;|$)/.exec(cabecera(cookie))?.[1];
  return valor as Locale | undefined;
}

/**
 * Idioma de una visita: manda lo que eligió la persona; si no eligió, el país desde donde entra; y si no se sabe el
 * país (`XX` desconocido, `T1` Tor, o sin Cloudflare delante), el idioma del navegador.
 */
export function localeForVisit({ cookie, pais, acepta }: Visita): Locale {
  const elegido = chosenLocale(cookie);
  if (elegido) return elegido;
  const codigo = cabecera(pais).toUpperCase();
  if (/^[A-Z]{2}$/.test(codigo) && codigo !== "XX") return PAISES_EN_ESPANOL.has(codigo) ? "es" : "en";
  return /^\s*es\b/i.test(cabecera(acepta)) ? "es" : DEFAULT_LOCALE;
}
