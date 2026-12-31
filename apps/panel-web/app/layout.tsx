import type { Metadata } from "next";
import type { ReactNode } from "react";
import { cookies } from "next/headers";
import { Inter, JetBrains_Mono, Montserrat } from "next/font/google";
import "./globals.css";
import { THEME_COOKIE, normalizeTheme } from "@/lib/theme";
import { esNavidad } from "@/lib/navidad";
import { locale } from "@/lib/i18n";
import { VERSION_ES } from "@/lib/i18n/catalog";
import { t } from "@/lib/i18n";

const montserrat = Montserrat({
  variable: "--font-montserrat",
  subsets: ["latin"],
  display: "swap",
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  display: "swap",
});

// Los íconos se declaran aquí (no con `app/favicon.ico`, `icon.svg` y `apple-icon.png`) para poder cambiarlos en
// temporada navideña (1 dic – 6 ene). El layout lee cookies, así que se evalúa en cada petición.
export function generateMetadata(): Metadata {
  const dir = esNavidad() ? "/icons/navidad" : "/icons";
  return {
    title: {
      default: "Panel · SolversHub",
      template: "%s · SolversHub",
    },
    description: t("SolversHub control center — AI-powered solutions hub."),
    icons: {
      icon: [
        { url: `${dir}/favicon.svg`, type: "image/svg+xml" },
        { url: esNavidad() ? "/icons/navidad/favicon.ico" : "/favicon.ico", sizes: "48x48" },
      ],
      apple: `${dir}/apple-touch-icon.png`,
    },
  };
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  const store = await cookies();
  const theme = normalizeTheme(store.get(THEME_COOKIE)?.value);
  const idioma = locale();

  return (
    <html
      lang={idioma}
      data-theme={theme}
      className={`${montserrat.variable} ${inter.variable} ${jetbrainsMono.variable} h-full`}
    >
      {idioma === "es" && (
        <head>
          {/* Bloquea a propósito: el catálogo tiene que estar antes de hidratar o el texto saltaría a inglés. */}
          {/* eslint-disable-next-line @next/next/no-sync-scripts */}
          <script src={`/i18n/${VERSION_ES}`} />
        </head>
      )}
      <body className="min-h-full antialiased">{children}</body>
    </html>
  );
}
