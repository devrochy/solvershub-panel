/** Tienda virtual (SPEC-63, HU-TDA-11): lo que la página «Tienda» decide sin pintar nada. */
import type { components } from "@/lib/api/schema";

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
export const COLORES: { clave: Color; nombre: string; ayuda: string }[] = [
  { clave: "primario", nombre: "Botones", ayuda: "El color principal de tu marca." },
  { clave: "texto_primario", nombre: "Texto de los botones", ayuda: "Va sobre el color de los botones." },
  { clave: "acento", nombre: "Enlaces y precios", ayuda: "Resalta lo que se puede tocar." },
  { clave: "texto", nombre: "Texto", ayuda: "Títulos y párrafos." },
  { clave: "fondo", nombre: "Fondo", ayuda: "El de toda la página." },
  { clave: "superficie", nombre: "Tarjetas", ayuda: "Fondo de tarjetas y secciones alternas." },
];
export const TIPOGRAFIAS: Record<string, string> = {
  sistema: "La del dispositivo", inter: "Inter", lora: "Lora", montserrat: "Montserrat", nunito: "Nunito",
  playfair: "Playfair", poppins: "Poppins", roboto: "Roboto",
};
export const BORDES = [
  { value: "rectos", label: "Rectos" }, { value: "suaves", label: "Suaves" }, { value: "redondos", label: "Redondos" },
];
export const POLITICAS: { clave: Politica; nombre: string; ayuda: string }[] = [
  { clave: "envios", nombre: "Envíos", ayuda: "A dónde llegas, cuánto tarda y cuánto cuesta." },
  { clave: "cambios", nombre: "Cambios y devoluciones", ayuda: "Plazos y condiciones." },
  { clave: "datos_personales", nombre: "Datos personales", ayuda: "Sin este texto la tienda muestra los productos, pero no recibe pedidos." },
];
export const ENTREGAS: { clave: Entrega; nombre: string }[] = [
  { clave: "domicilio", nombre: "Domicilio" }, { clave: "recoger_en_tienda", nombre: "Recoger en tu negocio" },
];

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
const TITULO: Campo = { clave: "titulo", nombre: "Título", max: 80 };

/** Los campos de texto de cada sección. Lo demás (productos elegidos, categorías) se conserva como llegó. */
export const SECCIONES: Record<Bloque["tipo"], { nombre: string; campos: Campo[] }> = {
  anuncio: { nombre: "Anuncio", campos: [{ clave: "texto", nombre: "Texto", max: 160, obligatorio: true }] },
  portada: {
    nombre: "Portada",
    campos: [
      { ...TITULO, obligatorio: true },
      { clave: "texto", nombre: "Texto", max: 160 },
      { clave: "boton.texto", nombre: "Texto del botón", max: 30, ayuda: "Sin texto no hay botón." },
      {
        clave: "boton.destino", nombre: "El botón lleva a", max: 0,
        opciones: [{ value: "catalogo", label: "Los productos" }, { value: "contacto", label: "El contacto" }],
      },
    ],
  },
  categorias: { nombre: "Categorías", campos: [TITULO] },
  destacados: { nombre: "Productos destacados", campos: [TITULO] },
  cuadricula: {
    nombre: "Productos",
    campos: [
      TITULO,
      { clave: "columnas", nombre: "Productos por fila", max: 0, ayuda: "En el celular se ajusta solo.", opciones: ["2", "3", "4"].map((n) => ({ value: n, label: n })) },
    ],
  },
  texto_imagen: {
    nombre: "Texto con imagen",
    campos: [
      TITULO,
      { clave: "texto", nombre: "Texto", max: 1000, forma: "largo", obligatorio: true },
      { clave: "imagen_a_la", nombre: "Imagen a la", max: 0, opciones: [{ value: "derecha", label: "Derecha" }, { value: "izquierda", label: "Izquierda" }] },
    ],
  },
  preguntas: { nombre: "Preguntas frecuentes", campos: [TITULO] },
  contacto: {
    nombre: "Contacto",
    campos: [
      TITULO,
      { clave: "whatsapp", nombre: "WhatsApp", max: 30, ayuda: "Con indicativo: +57 300 123 4567." },
      { clave: "telefono", nombre: "Teléfono", max: 20 },
      { clave: "correo", nombre: "Correo", max: 254 },
      { clave: "direccion", nombre: "Dirección", max: 160 },
      { clave: "horario", nombre: "Horario", max: 160 },
      { clave: "instagram", nombre: "Instagram", max: 50, ayuda: "Solo el usuario, sin @." },
      { clave: "facebook", nombre: "Facebook", max: 50, ayuda: "Solo el usuario, sin @." },
      { clave: "tiktok", nombre: "TikTok", max: 50, ayuda: "Solo el usuario, sin @." },
    ],
  },
  pie: { nombre: "Pie de página", campos: [{ clave: "texto", nombre: "Texto", max: 160, ayuda: "Sin texto sale el nombre de tu marca." }] },
};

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
  const marca = nombre.trim().slice(0, 60) || "Mi tienda";
  return {
    schema_version: 1,
    marca: { nombre: marca },
    bloques: [
      { tipo: "portada", visible: true, titulo: marca, boton: { texto: "Ver los productos", destino: "catalogo" } },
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
      return { nombre: "Publicada", tono: "success", detalle: "Cualquiera con la dirección puede verla." };
    case "pausada":
      return { nombre: "Pausada", tono: "warning", detalle: "El público no la ve. Los pedidos ya hechos siguen su curso." };
    case "retirada":
      return { nombre: "Retirada", tono: "warning", detalle: "Se cerró porque el plan o la suscripción no la cubren. Tu trabajo está guardado." };
    default:
      return { nombre: "Sin publicar", tono: "neutral", detalle: "Solo la ves tú. Se abre al público cuando la publiques." };
  }
}
