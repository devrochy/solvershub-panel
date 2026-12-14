import type { components } from "@/lib/api/schema";

/** Tipos de la API del pack inmobiliario (HU-INMO-11), derivados del OpenAPI. */
type S = components["schemas"];
export type InmuebleResumen = S["InmuebleResumen"];
export type InmuebleDetalle = S["InmuebleOut"];
export type InmuebleCuerpo = S["InmuebleIn"];
export type CaptacionResumen = S["CaptacionOut"];
export type CaptacionDetalle = S["CaptacionDetalle"];
export type ContratoResumen = S["ContratoOut"];
export type ContratoDetalle = S["ContratoDetalle"];
export type OpcionesInventario = S["OpcionesInventario"];
export type ResumenInventario = S["ResumenInventario"];
export type ReporteImportacion = S["ReporteImportacionOut"];
export type Pagina<T> = { items: T[]; total: number; page: number; page_size: number; has_more: boolean };

export const BASE = "/pack/inmobiliario";
export const BFF = "/api/pack/inmobiliario";

export type Tono = "neutral" | "info" | "success" | "warning" | "danger";

export const ESTADOS: Record<string, { label: string; tono: Tono }> = {
  borrador: { label: "Borrador", tono: "neutral" },
  en_validacion: { label: "En validación", tono: "warning" },
  publicado: { label: "Publicado", tono: "success" },
  reservado: { label: "Reservado", tono: "info" },
  arrendado: { label: "Arrendado", tono: "info" },
  vendido: { label: "Vendido", tono: "info" },
  retirado: { label: "Retirado", tono: "danger" },
};

export const OPERACIONES: Record<string, string> = {
  venta: "Venta",
  arriendo: "Arriendo",
  venta_arriendo: "Venta y arriendo",
};

export const ESTADOS_CAPTACION: Record<string, { label: string; tono: Tono }> = {
  borrador: { label: "Borrador", tono: "neutral" },
  enviada: { label: "Por validar", tono: "warning" },
  en_validacion: { label: "En validación", tono: "warning" },
  aprobada: { label: "Aprobada", tono: "success" },
  rechazada: { label: "Rechazada", tono: "danger" },
};

export const ESTADOS_CONTRATO: Record<string, { label: string; tono: Tono }> = {
  borrador: { label: "Borrador", tono: "neutral" },
  vigente: { label: "Vigente", tono: "success" },
  terminado: { label: "Terminado", tono: "info" },
};

export const ESTADOS_COBRO: Record<string, { label: string; tono: Tono }> = {
  sin_suscripcion: { label: "Sin cobro", tono: "neutral" },
  al_dia: { label: "Al día", tono: "success" },
  pendiente: { label: "Pendiente", tono: "warning" },
  en_mora: { label: "En mora", tono: "danger" },
};

export const ESTADOS_CARGO: Record<string, { label: string; tono: Tono }> = {
  pendiente: { label: "Pendiente", tono: "warning" },
  pagado: { label: "Pagado", tono: "success" },
  vencido: { label: "Vencido", tono: "danger" },
};

/** «apartamento» → «Apartamento»; «zona_bbq» → «Zona bbq». */
export function etiqueta(valor: string | null | undefined): string {
  if (!valor) return "";
  const texto = valor.replace(/_/g, " ");
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/** El precio que se ve en la lista: el canon si se arrienda, el de venta si no (con ambos, los dos). */
export function precioEnPalabras(
  i: { operacion: string; precio_venta?: string | null; canon_mensual?: string | null },
  formato: (n: number) => string,
): string {
  const venta = i.precio_venta ? formato(Number(i.precio_venta)) : null;
  const canon = i.canon_mensual ? `${formato(Number(i.canon_mensual))}/mes` : null;
  return [venta, canon].filter(Boolean).join(" · ") || "Sin precio";
}

export type FiltrosInventario = {
  q?: string;
  operacion?: string;
  estado?: string;
  tipo?: string;
  sin_ubicacion?: boolean;
  page?: number;
};

/** Query de la API (y del enlace de la página) con solo lo que tiene valor. */
export function queryDe(f: FiltrosInventario): string {
  const p = new URLSearchParams();
  if (f.q) p.set("q", f.q);
  if (f.operacion) p.set("operacion", f.operacion);
  if (f.estado) p.set("estado", f.estado);
  if (f.tipo) p.set("tipo", f.tipo);
  if (f.sin_ubicacion) p.set("sin_ubicacion", "true");
  if (f.page && f.page > 1) p.set("page", String(f.page));
  const s = p.toString();
  return s ? `?${s}` : "";
}

/** Una celda de hoja de cálculo como texto de CSV: fechas en ISO, nulos vacíos, sin saltos de línea sueltos. */
function celdaCsv(valor: unknown): string {
  if (valor === null || valor === undefined) return "";
  const texto = valor instanceof Date ? valor.toISOString().slice(0, 10) : String(valor);
  return /[",;\n\r]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto;
}

/** Las filas de una hoja de Excel como el CSV que espera la API (el servidor solo lee CSV). */
export function filasACsv(filas: unknown[][]): string {
  return filas
    .filter((fila) => fila.some((c) => c !== null && c !== undefined && String(c).trim() !== ""))
    .map((fila) => fila.map(celdaCsv).join(","))
    .join("\n");
}

export const esExcel = (a: File) => /\.xlsx$/i.test(a.name);
export const esCsv = (a: File) => a.type === "text/csv" || /\.csv$/i.test(a.name);

/** Texto del error de una respuesta del BFF (`{error: string | {message}}`). */
export function mensajeDeError(json: unknown, porDefecto: string): string {
  const e = (json as { error?: unknown } | null)?.error;
  if (typeof e === "string") return e;
  if (e && typeof e === "object" && "message" in e && typeof (e as { message: unknown }).message === "string") {
    return (e as { message: string }).message;
  }
  return porDefecto;
}
