"use client";

import { LOCALE_COOKIE, LOCALE_MAX_AGE, LOCALES, locale, t, type Locale } from "@/lib/i18n";
import { cn } from "@/lib/utils";

/** Cada idioma en su propio idioma: lo reconoce quien no entiende el que está viendo. */
const NOMBRE: Record<Locale, string> = { en: "English", es: "Español" };

function elegir(idioma: Locale) {
  // También si es el actual: pudo venir del país, y así deja de cambiar al viajar.
  document.cookie = `${LOCALE_COOKIE}=${idioma}; path=/; max-age=${LOCALE_MAX_AGE}; samesite=lax`;
  if (idioma === locale()) return;
  window.location.reload();
}

/**
 * Selector de idioma (tarjeta de la cuenta y pantallas sin sesión). Guarda la preferencia en una cookie y recarga: el
 * idioma se fija al cargar el documento (`<html lang>` y el catálogo).
 */
export function LanguageSwitch({ className }: { className?: string }) {
  const actual = locale();

  return (
    <div role="group" aria-label={t("Language")} className={cn("flex items-center rounded-md border border-border-soft p-0.5", className)}>
      {LOCALES.map((idioma) => (
        <button
          key={idioma}
          type="button"
          lang={idioma}
          aria-pressed={idioma === actual}
          onClick={() => elegir(idioma)}
          className={cn(
            "min-h-7 rounded px-2 text-xs transition-colors focus-visible:outline-2 focus-visible:outline-focus",
            idioma === actual ? "bg-surface-raised font-medium text-headline" : "text-text-soft hover:text-body",
          )}
        >
          {NOMBRE[idioma]}
        </button>
      ))}
    </div>
  );
}
