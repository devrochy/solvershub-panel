/**
 * Abrir el manual de marca en el navegador (HU-TDA-16, ADR-0235): de aquí salen el texto de sus páginas o hojas dibujadas,
 * nunca el PDF. PDF.js se descarga solo al elegir un archivo y trabaja en un proceso aparte; no ejecuta los scripts del PDF.
 */
import type { PDFDocumentLoadingTask, PDFDocumentProxy } from "pdfjs-dist";

export const MAX_BYTES_MANUAL = 20 * 1024 * 1024;
export const MAX_PAGINAS = 20;
export const POR_HOJA = 4;
const MAX_TEXTO = 5_000;
const PLAZO_MS = 60_000;
/** Con menos letras que estas, la página es un dibujo: su texto está convertido en trazos o es una foto. */
const MIN_LETRAS = 25;
const ANCHO_CASILLA = 800;
const MAX_PIXELES = 16_000_000;
/** Lo más que recibe el servidor por hoja y por logo. */
const MAX_BYTES_IMAGEN = 2 * 1024 * 1024;

export type Motivo = "clave" | "danado" | "lento" | "lector";
export class ManualIlegible extends Error {
  constructor(readonly motivo: Motivo) {
    super(motivo);
  }
}

export type Modo = "texto" | "imagen";
export type PaginaTexto = { numero: number; texto: string };
export type Preparado = { modo: Modo; paginas: PaginaTexto[]; hojas: Blob[] };
export type Recuadro = { x: number; y: number; ancho: number; alto: number };
export type Manual = {
  huella: string;
  total: number;
  preparar: (paginas: number[], modo?: Modo) => Promise<Preparado>;
  dibujar: (pagina: number, ancho: number) => Promise<HTMLCanvasElement>;
  cerrar: () => void;
};

async function aTiempo<T>(trabajo: Promise<T>): Promise<T> {
  let reloj: ReturnType<typeof setInterval>;
  let falta = PLAZO_MS;
  const plazo = new Promise<never>((_, no) => {
    // Con la pestaña oculta el navegador deja de dibujar: ese tiempo no cuenta.
    reloj = setInterval(() => {
      if (!document.hidden && (falta -= 1_000) <= 0) no(new ManualIlegible("lento"));
    }, 1_000);
  });
  return Promise.race([trabajo, plazo]).finally(() => clearInterval(reloj));
}

function motivoDe(error: unknown): ManualIlegible {
  if (error instanceof ManualIlegible) return error;
  const { name, message } = (error ?? {}) as Partial<Error>;
  // El proceso aparte no se pudo descargar: PDF.js lo dice solo en el mensaje.
  if (message?.includes("fake worker")) return new ManualIlegible("lector");
  return new ManualIlegible(name === "PasswordException" ? "clave" : "danado");
}

const letras = (texto: string) => texto.match(/[\p{L}\p{N}]/gu)?.length ?? 0;
const lienzo = (ancho: number, alto: number) => Object.assign(document.createElement("canvas"), { width: Math.round(ancho), height: Math.round(alto) });
const aArchivo = (c: HTMLCanvasElement, tipo: string, calidad?: number) =>
  new Promise<Blob>((si, no) => c.toBlob((b) => (b ? si(b) : no(new ManualIlegible("danado"))), tipo, calidad));

export async function abrirManual(archivo: File): Promise<Manual> {
  let tarea: PDFDocumentLoadingTask | undefined;
  try {
    return await aTiempo((async () => {
      const datos = new Uint8Array(await archivo.arrayBuffer());
      // Antes de abrirlo: PDF.js se queda con los datos.
      const suma = new Uint8Array(await crypto.subtle.digest("SHA-256", datos));
      const huella = Array.from(suma, (b) => b.toString(16).padStart(2, "0")).join("");
      const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs").catch(() => {
        throw new ManualIlegible("lector"); // sin red, o una versión nueva del panel ya no tiene este archivo
      });
      const base = `/pdfjs/${pdfjs.version}`;
      pdfjs.GlobalWorkerOptions.workerSrc = `${base}/pdf.worker.min.mjs`;
      tarea = pdfjs.getDocument({
        data: datos, cMapUrl: `${base}/cmaps/`, iccUrl: `${base}/iccs/`, standardFontDataUrl: `${base}/standard_fonts/`, wasmUrl: `${base}/wasm/`,
      });
      const doc = await tarea.promise;
      return manualDe(doc, huella, () => void tarea?.destroy());
    })());
  } catch (e) {
    void tarea?.destroy();
    throw motivoDe(e);
  }
}

function manualDe(doc: PDFDocumentProxy, huella: string, cerrar: () => void): Manual {
  async function textoDe(numero: number): Promise<string> {
    const pagina = await doc.getPage(numero);
    const { items } = await pagina.getTextContent();
    pagina.cleanup();
    return items.map((i) => ("str" in i ? i.str + (i.hasEOL ? "\n" : "") : "")).join("").replace(/[^\S\n]+/g, " ").slice(0, MAX_TEXTO)
      .replace(/\p{Surrogate}/gu, ""); // el corte o el PDF pueden dejar medio carácter
  }

  async function dibujar(numero: number, ancho: number): Promise<HTMLCanvasElement> {
    const pagina = await doc.getPage(numero);
    const natural = pagina.getViewport({ scale: 1 });
    // Una página muy alta no puede pedir un dibujo enorme, y Safari en iPhone deja en blanco los que pasan de ese tope.
    const tope = Math.sqrt(MAX_PIXELES / (natural.width * natural.height));
    const viewport = pagina.getViewport({ scale: Math.min(ancho / natural.width, (ancho * 3) / natural.height, tope) });
    const canvas = lienzo(viewport.width, viewport.height);
    await pagina.render({ canvas, viewport }).promise;
    pagina.cleanup();
    return canvas;
  }

  /** Cuatro páginas por hoja, cada una centrada en su casilla: el servidor sabe qué página es por el lugar. */
  async function hoja(numeros: number[]): Promise<Blob> {
    const dibujos = [];
    for (const n of numeros) dibujos.push(await dibujar(n, ANCHO_CASILLA));
    const alto = Math.round(Math.min(Math.max(...dibujos.map((d) => d.height)), ANCHO_CASILLA * 1.5));
    const c = lienzo(ANCHO_CASILLA * 2, alto * 2);
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, c.width, c.height);
    dibujos.forEach((d, i) => {
      const escala = Math.min(ANCHO_CASILLA / d.width, alto / d.height);
      const [w, h] = [d.width * escala, d.height * escala];
      ctx.drawImage(d, (i % 2) * ANCHO_CASILLA + (ANCHO_CASILLA - w) / 2, Math.floor(i / 2) * alto + (alto - h) / 2, w, h);
    });
    // Una hoja llena de fotos puede pasar de lo que recibe el servidor: se guarda con menos detalle.
    for (const calidad of [0.85, 0.7, 0.5]) {
      const jpeg = await aArchivo(c, "image/jpeg", calidad);
      if (jpeg.size <= MAX_BYTES_IMAGEN) return jpeg;
    }
    return aArchivo(c, "image/jpeg", 0.3);
  }

  async function preparar(numeros: number[], pedido?: Modo): Promise<Preparado> {
    const textos: PaginaTexto[] = [];
    if (pedido !== "imagen") for (const numero of numeros) textos.push({ numero, texto: await textoDe(numero) });
    const conTexto = textos.filter((p) => letras(p.texto) >= MIN_LETRAS).length;
    if (conTexto > 0 && conTexto * 2 >= numeros.length) return { modo: "texto", paginas: textos, hojas: [] };
    const hojas = [];
    for (let i = 0; i < numeros.length; i += POR_HOJA) hojas.push(await hoja(numeros.slice(i, i + POR_HOJA)));
    return { modo: "imagen", paginas: numeros.map((numero) => ({ numero, texto: "" })), hojas };
  }

  const cuidado = <A extends unknown[], T>(f: (...a: A) => Promise<T>) => (...a: A) => aTiempo(f(...a)).catch((e) => Promise.reject(motivoDe(e)));
  return { huella, total: doc.numPages, preparar: cuidado(preparar), dibujar: cuidado(dibujar), cerrar };
}

/** El recuadro del logo como PNG de hasta 2 MB. `recuadro` va de 0 a 1 sobre la página. */
export async function recortar(manual: Manual, pagina: number, recuadro: Recuadro): Promise<File> {
  for (let lado = 1_000; ; lado /= 2) {
    const dibujo = await manual.dibujar(pagina, Math.min(4_000, lado / Math.max(recuadro.ancho, 0.05)));
    const c = lienzo(Math.max(1, recuadro.ancho * dibujo.width), Math.max(1, recuadro.alto * dibujo.height));
    c.getContext("2d")!.drawImage(dibujo, -recuadro.x * dibujo.width, -recuadro.y * dibujo.height);
    const png = await aArchivo(c, "image/png");
    if (png.size <= MAX_BYTES_IMAGEN || lado < 200) return new File([png], "logo.png", { type: "image/png" });
  }
}

/** «1-12, 15» → números en orden. `null` si no se entiende, se sale del documento o son demasiadas. */
export function paginasDe(texto: string, total: number): number[] | null {
  const salida = new Set<number>();
  for (const parte of texto.split(/[,;]/)) {
    const m = /^\s*(\d{1,4})\s*(?:[-–]\s*(\d{1,4})\s*)?$/.exec(parte);
    if (!m) return null;
    const [desde, hasta] = [Number(m[1]), Number(m[2] ?? m[1])];
    if (desde < 1 || hasta < desde || hasta > total) return null;
    for (let n = desde; n <= hasta; n++) salida.add(n);
  }
  return salida.size > MAX_PAGINAS ? null : [...salida].sort((a, b) => a - b);
}
