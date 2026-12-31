/** Tienda virtual (SPEC-63, HU-TDA-11): lo que la página «Tienda» decide sin pintar nada. */
import type { components } from "@/lib/api/schema";
import { localized, localizedList, t as texto } from "@/lib/i18n";

type E = components["schemas"];
export type Tienda = E["TiendaOut"];
export type Config = E["ConfigTienda"];
export type Bloque = Config["bloques"][number];
export type Version = E["TiendaVersionOut"];
export type DetalleDeVersion = E["TiendaVersionDetalleOut"];
export type Versiones = E["TiendaVersionesOut"];
export type VistaPrevia = E["TiendaVistaPreviaOut"];
export type Direccion = E["TiendaSubdominioDisponibleOut"];
export type Politica = keyof NonNullable<Config["politicas"]>;
export type Entrega = NonNullable<NonNullable<Config["compra"]>["entregas"]>[number];
export type Color = keyof typeof COLORES_BASE;

export const COLORES_BASE = {
  fondo: "#ffffff", superficie: "#f5f5f5", texto: "#1a1a1a", primario: "#1f3a8a", texto_primario: "#ffffff", acento: "#1f3a8a",
};
export const COLORES: { clave: Color; nombre: string; ayuda: string }[] = localizedList(() => [
  { clave: "primario", nombre: texto("Buttons"), ayuda: texto("Your brand's main color.") },
  { clave: "texto_primario", nombre: texto("Button text||de-los-botones"), ayuda: texto("Goes on top of the button color.") },
  { clave: "acento", nombre: texto("Links and prices"), ayuda: texto("Highlights what can be tapped.") },
  { clave: "texto", nombre: texto("Text"), ayuda: texto("Headings and paragraphs.") },
  { clave: "fondo", nombre: texto("Background"), ayuda: texto("The one for the whole page.") },
  { clave: "superficie", nombre: texto("Cards"), ayuda: texto("Background of cards and alternate sections.") },
]);
export const TIPOGRAFIAS: Record<string, string> = localized(() => ({
  sistema: texto("The device's font"), inter: "Inter", lora: "Lora", montserrat: "Montserrat", nunito: "Nunito",
  playfair: "Playfair", poppins: "Poppins", roboto: "Roboto",
}));
export const BORDES = localizedList(() => [
  { value: "rectos", label: texto("Square") }, { value: "suaves", label: texto("Soft") }, { value: "redondos", label: texto("Round") },
]);
export const POLITICAS: { clave: Politica; nombre: string; ayuda: string }[] = localizedList(() => [
  { clave: "envios", nombre: texto("Shipping"), ayuda: texto("Where you deliver, how long it takes and what it costs.") },
  { clave: "cambios", nombre: texto("Exchanges and returns"), ayuda: texto("Time limits and conditions.") },
  { clave: "datos_personales", nombre: texto("Personal data"), ayuda: texto("Without this text the store shows the products but doesn't take orders.") },
]);
export const ENTREGAS: { clave: Entrega; nombre: string }[] = localizedList(() => [
  { clave: "domicilio", nombre: texto("Delivery") }, { clave: "recoger_en_tienda", nombre: texto("Pickup at your business") },
]);

// ------------------------------------------------------------------ secciones
export type Campo = {
  clave: string;
  nombre: string;
  max: number;
  forma?: "largo";
  obligatorio?: boolean;
  ayuda?: string;
  opciones?: { value: string; label: string }[];
};
const TITULO: Campo = localized(() => ({ clave: "titulo", nombre: texto("Title"), max: 80 }));

/** Los campos de texto de cada sección. Lo demás (productos elegidos, categorías) se conserva como llegó. */
export const SECCIONES: Record<Bloque["tipo"], { nombre: string; campos: Campo[] }> = localized(() => ({
  anuncio: { nombre: texto("Announcement"), campos: [{ clave: "texto", nombre: texto("Text"), max: 160, obligatorio: true }] },
  portada: {
    nombre: texto("Hero"),
    campos: [
      { ...TITULO, obligatorio: true },
      { clave: "texto", nombre: texto("Text"), max: 160 },
      { clave: "boton.texto", nombre: texto("Button text"), max: 30, ayuda: texto("No text, no button.") },
      {
        clave: "boton.destino", nombre: texto("The button goes to"), max: 0,
        opciones: [{ value: "catalogo", label: texto("The products") }, { value: "contacto", label: texto("The contact info") }],
      },
    ],
  },
  categorias: { nombre: texto("Categories"), campos: [TITULO] },
  destacados: { nombre: texto("Featured products"), campos: [TITULO] },
  cuadricula: {
    nombre: texto("Products"),
    campos: [
      TITULO,
      { clave: "columnas", nombre: texto("Products per row"), max: 0, ayuda: texto("Adjusts itself on phones."), opciones: ["2", "3", "4"].map((n) => ({ value: n, label: n })) },
    ],
  },
  texto_imagen: {
    nombre: texto("Text with image"),
    campos: [
      TITULO,
      { clave: "texto", nombre: texto("Text"), max: 1000, forma: "largo", obligatorio: true },
      { clave: "imagen_a_la", nombre: texto("Image on the"), max: 0, opciones: [{ value: "derecha", label: texto("Right") }, { value: "izquierda", label: texto("Left") }] },
    ],
  },
  preguntas: { nombre: texto("FAQ"), campos: [TITULO] },
  contacto: {
    nombre: texto("Contact"),
    campos: [
      TITULO,
      { clave: "whatsapp", nombre: "WhatsApp", max: 30, ayuda: texto("With country code: +57 300 123 4567.") },
      { clave: "telefono", nombre: texto("Phone"), max: 20 },
      { clave: "correo", nombre: texto("Email"), max: 254 },
      { clave: "direccion", nombre: texto("Address"), max: 160 },
      { clave: "horario", nombre: texto("Business hours"), max: 160 },
      { clave: "instagram", nombre: "Instagram", max: 50, ayuda: texto("Just the username, without @.") },
      { clave: "facebook", nombre: "Facebook", max: 50, ayuda: texto("Just the username, without @.") },
      { clave: "tiktok", nombre: "TikTok", max: 50, ayuda: texto("Just the username, without @.") },
    ],
  },
  pie: { nombre: texto("Footer"), campos: [{ clave: "texto", nombre: texto("Text"), max: 160, ayuda: texto("With no text, your brand name is shown.") }] },
}));

export function leerCampo(bloque: Bloque, clave: string): string {
  const [uno, dos] = clave.split(".") as [string, string?];
  const valor = (bloque as Record<string, unknown>)[uno];
  const final = dos ? (valor as Record<string, unknown> | null | undefined)?.[dos] : valor;
  return final == null ? "" : String(final);
}

/** El bloque con un campo cambiado. El botón de la portada existe solo si tiene texto. */
export function cambiarCampo(bloque: Bloque, clave: string, valor: string): Bloque {
  if (bloque.tipo === "portada" && clave.startsWith("boton.")) {
    return { ...bloque, boton: { texto: "", destino: "catalogo", ...bloque.boton, [clave.slice(6)]: valor } as typeof bloque.boton };
  }
  return { ...bloque, [clave]: clave === "columnas" ? Number(valor) : valor } as Bloque;
}

export function mover<T>(lista: readonly T[], desde: number, hasta: number): T[] {
  const copia = [...lista];
  const [pieza] = copia.splice(desde, 1);
  if (pieza !== undefined) copia.splice(hasta, 0, pieza);
  return copia;
}

// ------------------------------------------------------------------ guardar
const vacio = (v: unknown) => typeof v === "string" && !v.trim();

/** Un texto opcional que se dejó en blanco viaja como `null`: la API no admite textos vacíos. */
function sinVacios<T extends object>(datos: T, menos: readonly string[] = []): T {
  return Object.fromEntries(Object.entries(datos).map(([k, v]) => [k, vacio(v) && !menos.includes(k) ? null : v])) as T;
}

/** La configuración lista para enviar: **completa**, con lo que esta página no edita tal como llegó. */
export function paraGuardar(c: Config): Config {
  return {
    ...c,
    marca: sinVacios(c.marca, ["nombre"]),
    politicas: c.politicas && sinVacios(c.politicas),
    buscadores: c.buscadores && sinVacios(c.buscadores),
    asistente: c.asistente && sinVacios(c.asistente),
    bloques: c.bloques.map((b) => {
      const obligatorios = SECCIONES[b.tipo].campos.filter((x) => x.obligatorio).map((x) => x.clave);
      const limpio = sinVacios(b, obligatorios);
      return limpio.tipo === "portada" && vacio(limpio.boton?.texto) ? { ...limpio, boton: null } : limpio;
    }),
  };
}

export const hayCambios = (a: Config, b: Config) => JSON.stringify(paraGuardar(a)) !== JSON.stringify(paraGuardar(b));

/** La tienda sencilla con la que se empieza. Se llena después: el contacto vacío no se ve. */
export function tiendaInicial(nombre: string): Config {
  const marca = nombre.trim().slice(0, 60) || texto("My store");
  return {
    schema_version: 1,
    marca: { nombre: marca },
    bloques: [
      { tipo: "portada", visible: true, titulo: marca, boton: { texto: texto("View products"), destino: "catalogo" } },
      { tipo: "cuadricula", visible: true, columnas: 3 },
      { tipo: "contacto", visible: true },
      { tipo: "pie", visible: true },
    ],
  };
}

// ------------------------------------------------------------------ errores
export type Errores = Record<string, string>;

/** `config.bloques.1.portada.titulo` → `bloques.1.titulo`: la API intercala el tipo del bloque. */
export function erroresPorCampo(fields: Errores | undefined): Errores {
  return Object.fromEntries(
    Object.entries(fields ?? {}).map(([campo, mensaje]) => [
      campo.replace(/^config\./, "").replace(/^(bloques\.\d+)\.[a-z_]+(?=\.)/, "$1"), mensaje,
    ]),
  );
}

/** Los colores que no se leen bien, con uno parecido que sí (`contraste_insuficiente`). */
export function coloresPropuestos(details: unknown): Partial<Record<Color, string>> {
  const lista = (details as { colores?: { campo: string; propuesto: string | null }[] } | null)?.colores ?? [];
  return Object.fromEntries(lista.flatMap((c) => (c.propuesto ? [[c.campo.split(".").pop(), c.propuesto]] : [])));
}

export type Parte = "marca" | "secciones" | "ajustes" | "anteriores";
export function parteDelError(errores: Errores): Parte | null {
  const primero = Object.keys(errores)[0];
  if (!primero) return null;
  if (primero.startsWith("bloques")) return "secciones";
  return /^(marca|tema)/.test(primero) ? "marca" : "ajustes";
}

// ------------------------------------------------------------------ estado
export type Tono = "success" | "neutral" | "warning";
export function estadoEnPalabras(t: Tienda): { nombre: string; tono: Tono; detalle: string } {
  switch (t.status) {
    case "publicada":
      return { nombre: texto("Published||publicada"), tono: "success", detalle: texto("Anyone with the address can see it.") };
    case "pausada":
      return { nombre: texto("Paused"), tono: "warning", detalle: texto("The public can't see it. Orders already placed carry on.") };
    case "retirada":
      return { nombre: texto("Taken down"), tono: "warning", detalle: texto("It was closed because the plan or subscription doesn't cover it. Your work is saved.") };
    default:
      return { nombre: texto("Unpublished"), tono: "neutral", detalle: texto("Only you can see it. It opens to the public when you publish it.") };
  }
}
