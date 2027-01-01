/** Leer el manual de marca (HU-TDA-16): lo que se decide sin pintar nada. */
import type { components } from "@/lib/api/schema";
import { t } from "@/lib/i18n";
import type { Motivo, Preparado } from "@/lib/manual-pdf";

type E = components["schemas"];
export type DatosMarca = E["TiendaMarcaOut"];
export type Lectura = E["TiendaMarcaLecturaOut"];
export type MarcaConfirmada = E["MarcaConfirmada"];
export type Letra = NonNullable<MarcaConfirmada["letra_titulos"]>;
/** Lo que la marca del manual fija en las dos propuestas. Los colores y el logo ya tienen su lugar en las preguntas. */
export type MarcaFija = Pick<E["RespuestasTienda"], "letra_titulos" | "letra_textos" | "tono" | "principal_fijo">;

export const leyendo = (l: Lectura | null | undefined): boolean => l?.status === "en_cola" || l?.status === "corriendo";

/** Cuánto cuesta cerca leer lo preparado. `null`: ahora no se pueden leer imágenes. */
export const costoDe = ({ estimado }: DatosMarca, { modo, hojas }: Preparado): number | null =>
  modo === "texto" ? estimado.creditos_texto : (estimado.creditos_hojas[hojas.length - 1] ?? null);

/** Tan claro que sobre blanco un botón no se ve: ahí la tienda usa otro color de la marca. */
export function muyClaro(color: string): boolean {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(color.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05) < 1.5;
}

export const fijaDe = (m: MarcaConfirmada): MarcaFija => ({
  letra_titulos: m.letra_titulos ?? null, letra_textos: m.letra_textos ?? null, tono: m.tono, principal_fijo: !!m.colores?.length,
});

/** La marca con la que empieza la revisión: la que el dueño ya corrigió o, si no, la que se encontró. */
export function borradorDe(l: Lectura): MarcaConfirmada {
  if (l.confirmada) return l.confirmada;
  const e = l.encontrada;
  const letra = (x: string | undefined) => (x && x !== "sistema" ? (x as Letra) : null);
  return {
    colores: e?.colores?.map((c) => c.color) ?? [],
    letra_titulos: letra(e?.letra_titulos?.tipografia),
    letra_textos: letra(e?.letra_textos?.tipografia),
    tono: e?.tono?.texto ?? "",
    logo: null,
  };
}

/** Por qué no se pudo abrir y qué hacer. Nunca cuesta. */
export function motivoDelManual(motivo: Motivo): string {
  switch (motivo) {
    case "clave":
      return t("This PDF has a password. Save a copy without it, or continue with your logo and the questions.");
    case "lector":
      return t("We couldn't load the PDF reader. Reload the page and try again, or continue with your logo and the questions.");
    case "lento":
      return t("This PDF is taking too long on this device. Try a lighter one or fewer pages, or continue with your logo and the questions.");
    default:
      return t("We couldn't open this PDF. Export it again, or continue with your logo and the questions.");
  }
}
