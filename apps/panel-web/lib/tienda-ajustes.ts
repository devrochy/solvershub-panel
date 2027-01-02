/** Ajustar la tienda hablando (HU-TDA-17): cómo se cuenta la diferencia, sin pintar nada. */
import type { components } from "@/lib/api/schema";
import { t } from "@/lib/i18n";
import { BORDES, COLORES, SECCIONES, TIPOGRAFIAS, type Bloque } from "@/lib/tienda";

type E = components["schemas"];
export type Ajustes = E["TiendaAjustesOut"];
export type Ajuste = E["TiendaAjusteOut"];
export type Diferencia = E["TiendaDiferencia"];
type Seccion = E["TiendaSeccionRef"];
type Valores = Diferencia["antes"];

export const MAX_PEDIDO = 500;
/** Rechazos que dejan viejo lo que se muestra: la diferencia, el costo o lo que queda hoy. */
export const AJUSTE_VIEJO = new Set([
  "ajuste_cambio", "ajuste_no_aplica", "estado_invalido", "tienda_cambio", "estimado_cambio", "generaciones_al_tope", "plan_limit_creditos", "generacion_en_curso",
]);

export const nombreDeSeccion = ({ tipo, titulo }: Seccion): string => {
  const nombre = SECCIONES[tipo as Bloque["tipo"]]?.nombre ?? t("Section");
  return titulo ? `${nombre} «${titulo}»` : nombre;
};

/** Qué cambia. Un campo que esta versión no conoce se dice en general, nunca con su clave. */
export function nombreDelCampo(d: Diferencia): string {
  const color = COLORES.find((c) => d.campo === `tema.colores.${c.clave}`);
  if (color) return t("Color: {nombre}", { nombre: color.nombre });
  switch (d.campo) {
    case "tema.tipografia_titulos": return t("Title lettering");
    case "tema.tipografia_textos": return t("Text lettering");
    case "tema.bordes": return t("Corners||bordes");
    case "marca.eslogan": return t("Slogan");
    case "buscadores.titulo": return t("Title in search engines");
    case "buscadores.descripcion": return t("Description in search engines");
    case "titulo": return t("Title");
    case "texto": return t("Text");
    case "boton": return t("Button text");
    case "visible": return t("Is it shown?||seccion");
    case "producto_id": return t("Product whose photo is shown");
    case "producto_ids": return t("Products");
    case "categoria_id": return t("Category");
    case "categoria_ids": return t("Categories");
    case "columnas": return t("Products per row");
    case "imagen_a_la": return t("Image on the");
    default: return t("Another change");
  }
}

/** El valor, dicho para una persona. Una lista vacía tiene un sentido distinto en cada campo. */
export function valorEnPalabras(campo: string, valores: Valores): string {
  if (!valores.length) {
    if (campo === "categoria_id" || campo === "categoria_ids") return t("All||categorias");
    return t("Nothing||valor");
  }
  const [uno] = valores;
  if (campo.startsWith("tema.tipografia")) return TIPOGRAFIAS[uno ?? ""] ?? String(uno);
  if (campo === "tema.bordes") return BORDES.find((b) => b.value === uno)?.label ?? String(uno);
  if (campo === "visible") return uno === "si" ? t("Yes") : t("No");
  if (campo === "imagen_a_la") return uno === "derecha" ? t("Right") : t("Left");
  return valores.map((v) => v ?? t("One that's no longer available")).join(", ");
}

/** Solo puede haber una por página: con su nombre basta. */
const UNICAS = new Set(["anuncio", "portada", "contacto", "pie"]);

/** Las filas de una misma sección, juntas y con su nombre. Lo de toda la página va sin sección. */
export function porSeccion(diferencia: readonly Diferencia[]): { nombre: string | null; filas: Diferencia[] }[] {
  const grupos: { seccion: Seccion | null; filas: Diferencia[] }[] = [];
  for (const d of diferencia) {
    const ultimo = grupos.at(-1);
    const seccion = d.seccion ?? null;
    if (ultimo && d.campo !== "agregada" && JSON.stringify(ultimo.seccion) === JSON.stringify(seccion)) ultimo.filas.push(d);
    else grupos.push({ seccion, filas: [d] });
  }
  const nombres = grupos.map(({ seccion }) => seccion && nombreDeSeccion(seccion));
  return grupos.map(({ seccion, filas }, i) => {
    const nombre = nombres[i];
    // Sin título, o con el mismo que otra, el nombre no dice cuál es.
    const dudosa = seccion?.lugar && !UNICAS.has(seccion.tipo) && (!seccion.titulo || nombres.filter((n) => n === nombre).length > 1);
    return { nombre: nombre && dudosa ? t("{nombre}, section {lugar} of the page", { nombre, lugar: seccion.lugar! }) : nombre, filas };
  });
}
