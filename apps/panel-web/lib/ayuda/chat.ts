/** Chat de ayuda (SPEC-64, HU-AYU-05): reglas que no dependen de React. */
import type { AyudaCalificacion, AyudaRespuesta } from "@/lib/api/types";
import { hrefDeAyuda } from "@/lib/ayuda/paginas";
import { localized, t } from "@/lib/i18n";
import { itemDeRuta } from "@/lib/shell/sesion";

export const PREGUNTA_MAX = 1000;
export const PREGUNTA_MIN = 2;

/** La sección del menú es la clave del permiso; bajo «Agentes» hay pantallas con el permiso de otra sección. */
export function seccionDeAyuda(ruta: string): string | null {
  return /^\/(agents|assistant)(\/|$)/.test(ruta) ? "agents" : (itemDeRuta(ruta)?.section ?? null);
}

export type Motivo = NonNullable<AyudaCalificacion["motivo_no_util"]>;
export const MOTIVOS: readonly Motivo[] = ["incorrecta", "incompleta", "no_entendi"];
export const ETIQUETA_DE_MOTIVO: Record<Motivo, string> = localized(() => ({
  incorrecta: t("It's wrong"),
  incompleta: t("It's incomplete"),
  no_entendi: t("I didn't understand it"),
}));

/** Los resultados sin redacción del modelo llevan un texto fijo, que el panel dice en el idioma de la persona. */
const TEXTO_FIJO: Partial<Record<AyudaRespuesta["resultado"], string>> = localized(() => ({
  sin_respuesta: t("I couldn't find that in the SolversHub guide. Try other words or write to the support team."),
  fuera_de_tema: t("I only answer questions about using and setting up SolversHub."),
  requiere_administrador: t("Whoever manages your business handles that. Ask them for help."),
  solo_enlaces: t("I can't write an answer right now, but these guide pages may help."),
}));

export function textoDeRespuesta(r: Pick<AyudaRespuesta, "resultado" | "respuesta">): string {
  return TEXTO_FIJO[r.resultado] ?? r.respuesta ?? t("This answer is no longer stored.");
}

export function hrefDeFuente(fuente: { slug: string; ancla: string }): string {
  const pagina = hrefDeAyuda(fuente.slug);
  return fuente.ancla ? `${pagina}#${encodeURIComponent(fuente.ancla)}` : pagina;
}

/* ---------------------------------------------------------------- texto de la respuesta */

export type Trozo = { tipo: "texto" | "negrita" | "codigo"; texto: string };
export type Linea = { trozos: Trozo[]; sub: Trozo[][] };
export type Bloque =
  | { tipo: "parrafo"; trozos: Trozo[] }
  | { tipo: "lista"; ordenada: boolean; desde: number; items: Linea[] };

/**
 * El Markdown simple que escribe la ayuda (párrafos, listas de un subnivel, negrita y código) como datos. Lo demás
 * queda como texto: la respuesta no puede traer HTML ni enlaces, y quien pinta esto nunca inserta HTML.
 */
export function leerRespuesta(markdown: string): Bloque[] {
  const bloques: Bloque[] = [];
  let parrafo: string[] = [];
  const cerrar = () => {
    if (parrafo.length) bloques.push({ tipo: "parrafo", trozos: trozos(parrafo.join(" ")) });
    parrafo = [];
  };
  let huboVacia = false;
  for (const cruda of markdown.split(/\r?\n/)) {
    const linea = cruda.trim();
    if (!linea) {
      cerrar();
      huboVacia = true;
      continue;
    }
    const ultimo = bloques.at(-1);
    const sangrada = /^(\t| {2,})/.test(cruda);
    const marca = /^(?:(\d{1,3})[.)]|[-*•])\s+(.*)$/.exec(linea);
    if (marca) {
      cerrar();
      const ordenada = marca[1] !== undefined;
      const item = ultimo?.tipo === "lista" ? ultimo.items.at(-1) : undefined;
      if (item && sangrada) item.sub.push(trozos(marca[2]));
      else if (ultimo?.tipo === "lista" && ultimo.ordenada === ordenada) ultimo.items.push({ trozos: trozos(marca[2]), sub: [] });
      else bloques.push({ tipo: "lista", ordenada, desde: Number(marca[1] ?? 1), items: [{ trozos: trozos(marca[2]), sub: [] }] });
    } else if (ultimo?.tipo === "lista" && parrafo.length === 0 && (sangrada || !huboVacia)) {
      // Sigue el texto del último punto.
      ultimo.items.at(-1)?.trozos.push({ tipo: "texto", texto: " " }, ...trozos(linea));
    } else {
      parrafo.push(linea.replace(/^#{1,6}\s+(.*?)\s*#*$/, "**$1**"));
    }
    huboVacia = false;
  }
  cerrar();
  return bloques;
}

function trozos(texto: string): Trozo[] {
  return texto
    .replace(/!?\[([^\]]*)\]\((?:[^()]|\([^()]*\))*\)/g, "$1")
    .split(/(\*\*[^*]+\*\*|`[^`]+`)/)
    .filter(Boolean)
    .map((p): Trozo => {
      if (p.length > 4 && p.startsWith("**") && p.endsWith("**")) return { tipo: "negrita", texto: p.slice(2, -2) };
      if (p.length > 2 && p.startsWith("`") && p.endsWith("`")) return { tipo: "codigo", texto: p.slice(1, -1) };
      return { tipo: "texto", texto: p };
    });
}
