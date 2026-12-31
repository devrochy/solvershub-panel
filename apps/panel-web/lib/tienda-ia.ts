/** Crear la tienda con IA (HU-TDA-14): lo que se decide sin pintar nada. */
import type { components } from "@/lib/api/schema";
import { localized, localizedList, t } from "@/lib/i18n";
import type { Bloque } from "@/lib/tienda";

type E = components["schemas"];
export type Generaciones = E["TiendaGeneracionesOut"];
export type Generacion = E["TiendaGeneracionOut"];
export type Propuesta = E["TiendaPropuestaOut"];
export type Respuestas = E["RespuestasTienda"];
export type Estilo = Respuestas["estilo"];
export const MAX_COLORES = 5;

export const ESTILOS: { value: Estilo; label: string; description: string }[] = localizedList(() => [
  { value: "sobrio", label: t("Understated"), description: t("Clean, with few colors.") },
  { value: "alegre", label: t("Cheerful"), description: t("Bright colors and round shapes.") },
  { value: "elegante", label: t("Elegant"), description: t("Calm, with classic lettering.") },
  { value: "natural", label: t("Natural"), description: t("Warm, with earthy tones.") },
]);

/** Los textos que puede escribir la IA, como los nombra la API. */
const CAMPOS: Record<string, string> = localized(() => ({
  eslogan: t("Slogan"),
  "anuncio.texto": t("Announcement text"),
  "contacto.titulo": t("Contact title"),
  "preguntas.titulo": t("FAQ title"),
  "portada.titulo": t("Hero title"),
  "portada.texto": t("Hero text"),
  "portada.boton": t("Hero button"),
  "destacados.titulo": t("Featured products title"),
  "categorias.titulo": t("Categories title"),
  "cuadricula.titulo": t("Products title"),
  "sobre.titulo": t("About the business title"),
  "sobre.texto": t("About the business text"),
  "buscadores.titulo": t("Title in search engines"),
  "buscadores.descripcion": t("Description in search engines"),
}));

/** Los nombres de los textos que se cambiaron. Uno que esta versión no conoce no se muestra con su clave. */
export const nombresDeCampos = (campos: readonly string[]): string[] => campos.flatMap((c) => (Object.hasOwn(CAMPOS, c) ? [CAMPOS[c]] : []));

const CAMPO_DE_LA_API: Record<string, string> = {
  "portada.boton.texto": "portada.boton", "texto_imagen.titulo": "sobre.titulo", "texto_imagen.texto": "sobre.texto",
};
export type TextosDeLaIA = Record<string, string>;

/** ¿Este texto sigue como lo escribió la IA? En cuanto el dueño lo cambia, deja de serlo. */
export function esDeLaIA(textos: TextosDeLaIA, campo: string, valor: string | null | undefined): boolean {
  return !!valor && textos[CAMPO_DE_LA_API[campo] ?? campo] === valor;
}

export const tieneTextoDeLaIA = (textos: TextosDeLaIA, bloque: Bloque, leer: (b: Bloque, clave: string) => string): boolean =>
  ["titulo", "texto", "boton.texto"].some((clave) => esDeLaIA(textos, `${bloque.tipo}.${clave}`, leer(bloque, clave)));

export const enMarcha = (g: Generacion | null | undefined): boolean => g?.status === "en_cola" || g?.status === "corriendo";

export const propuestaEnUso = (datos: Generaciones | null): Propuesta | null =>
  datos?.en_uso?.propuestas.find((p) => p.version_id === datos.en_uso?.elegida) ?? null;

/** Qué pasó y qué sigue. Nunca cambia la tienda, y eso se dice siempre. */
export function motivoDeFalla(codigo: string | null | undefined): string {
  switch (codigo) {
    case "proveedor":
      return t("The AI didn't respond. You weren't charged and your store didn't change.");
    case "sin_creditos":
      return t("Your credits ran out before starting. Your store didn't change.");
    case "sin_derecho":
      return t("Your plan or subscription doesn't cover this right now. Your store didn't change.");
    case "formato":
      return t("The AI answered something we couldn't use. Your store didn't change.");
    default:
      return t("We couldn't finish it. Your store didn't change.");
  }
}
