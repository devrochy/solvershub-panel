import type { components } from "@/lib/api/schema";
import { quoted, localized, t as i18nT } from "@/lib/i18n";

/**
 * Tipos de pago del negocio (ADR-0220, SPEC-59): contra entrega, una cuenta bancaria por tipo de transferencia y
 * una cuenta Wompi por tipo de pago en línea. El servidor valida y aplica el tope del plan; aquí solo se arma el
 * cuerpo, se avisa lo que falta antes de enviar y se cuenta el cupo en palabras.
 */

export type TipoDePago = components["schemas"]["TipoDePagoOut"];
export type TiposDePago = components["schemas"]["TiposDePagoOut"];
export type SeleccionDePagos = components["schemas"]["SeleccionOut"];
export type Kind = TipoDePago["kind"];

export const NOMBRE_DE_KIND: Record<Kind, string> = localized(() => ({
  contra_entrega: i18nT("Cash on delivery"),
  transferencia: i18nT("Payment by bank transfer"),
  pago_en_linea: i18nT("Online payment"),
}));

export const DESCRIPCION_DE_KIND: Record<Kind, string> = localized(() => ({
  contra_entrega: i18nT("The customer pays on receipt. It needs no verification and doesn't count toward the plan limit."),
  transferencia: i18nT("The agent sends this account and asks for the receipt."),
  pago_en_linea: i18nT("The agent sends a payment link from this Wompi account and confirms when it's paid."),
}));

const MAX_CAMPO = 80;

export type FormularioDeTipo = {
  nombre: string;
  instructions: string;
  // transferencia
  entity: string;
  accountType: string;
  accountNumber: string;
  holderName: string;
  documentType: string;
  holderDocument: string;
  proof_required: boolean;
  ocr_enabled: boolean;
  // pago en línea
  cuenta_id: string;
};

export function formularioVacio(): FormularioDeTipo {
  return {
    nombre: "",
    instructions: "",
    entity: "",
    accountType: "",
    accountNumber: "",
    holderName: "",
    documentType: "",
    holderDocument: "",
    proof_required: true,
    ocr_enabled: true,
    cuenta_id: "",
  };
}

export function formularioDesde(tipo: TipoDePago): FormularioDeTipo {
  const c = tipo.config as Record<string, unknown>;
  const texto = (k: string) => (typeof c[k] === "string" ? (c[k] as string) : "");
  return {
    ...formularioVacio(),
    nombre: tipo.nombre,
    instructions: tipo.instructions,
    entity: texto("entity"),
    accountType: texto("accountType"),
    accountNumber: texto("accountNumber"),
    holderName: texto("holderName"),
    documentType: texto("documentType"),
    holderDocument: texto("holderDocument"),
    proof_required: c.proof_required !== false,
    ocr_enabled: c.ocr_enabled !== false,
    cuenta_id: texto("cuenta_id"),
  };
}

/** La config que espera el servidor según el `kind`. Contra entrega no lleva. */
export function configDe(kind: Kind, f: FormularioDeTipo): Record<string, unknown> {
  if (kind === "transferencia") {
    return {
      entity: f.entity.trim(),
      accountType: f.accountType.trim(),
      accountNumber: f.accountNumber.trim(),
      holderName: f.holderName.trim(),
      // Opcional: solo viaja si se escribió, así una cuenta sin él conserva la forma de antes.
      ...(f.documentType.trim() ? { documentType: f.documentType.trim() } : {}),
      holderDocument: f.holderDocument.trim(),
      proof_required: f.proof_required,
      ocr_enabled: f.ocr_enabled && f.proof_required,
    };
  }
  if (kind === "pago_en_linea") return { cuenta_id: f.cuenta_id };
  return {};
}

/** Qué falta antes de enviar, o `null`. El servidor repite estas reglas. */
export function problemaDelFormulario(kind: Kind, f: FormularioDeTipo): string | null {
  if (!f.nombre.trim()) return i18nT("Give the payment type a name.");
  if (kind === "transferencia") {
    if (!f.entity.trim()) return i18nT("Enter the bank or institution.");
    if (!f.accountNumber.trim()) return i18nT("Enter the account number.");
    if (f.documentType.trim() && !f.holderDocument.trim()) return i18nT("Enter the account holder's ID number or remove its type.");
    const largo = [f.entity, f.accountType, f.accountNumber, f.holderName, f.documentType, f.holderDocument].some((t) => t.trim().length > MAX_CAMPO);
    if (largo) return i18nT("Each account field allows up to {MAX_CAMPO} characters.", { MAX_CAMPO });
  }
  if (kind === "pago_en_linea" && !f.cuenta_id) return i18nT("Choose the Wompi account used to collect.");
  return null;
}

/** «2 de 4 tipos de pago»: contra entrega no cuenta; sin tope, solo lo usado. */
export function usoEnPalabras(uso: TiposDePago["uso"]): string {
  const cuantos = uso.usados === 1 ? i18nT("1 payment type") : i18nT("{usados} payment types", { usados: uso.usados });
  return uso.limite === null ? cuantos : i18nT("{usados} of {limite} payment types", { usados: uso.usados, limite: uso.limite });
}

export function topeAlcanzado(uso: TiposDePago["uso"]): boolean {
  return uso.limite !== null && uso.usados >= uso.limite;
}

/** Resumen de la fila de Configuración: lo que el negocio ofrece hoy. */
export function resumenDePagos(items: TipoDePago[]): string {
  const activos = items.filter((t) => t.enabled);
  if (activos.length === 0) return i18nT("No active payment methods");
  const kinds = (["contra_entrega", "transferencia", "pago_en_linea"] as const).filter((k) => activos.some((t) => t.kind === k));
  return kinds.map((k) => NOMBRE_DE_KIND[k]).join(" · ");
}

/** Lo que ofrece un agente sin selección propia: todo lo encendido que no es en línea y el pago en línea predeterminado. */
export function idsPorDefecto(tipos: TipoDePago[]): string[] {
  return tipos.filter((t) => t.enabled && (t.kind !== "pago_en_linea" || t.is_default)).map((t) => t.id);
}

/** Marcar un pago en línea desmarca el otro: un agente cobra con una sola cuenta. */
export function alternarTipo(tipos: TipoDePago[], elegidos: string[], id: string): string[] {
  if (elegidos.includes(id)) return elegidos.filter((x) => x !== id);
  const nuevo = tipos.find((t) => t.id === id);
  const sinOtroEnLinea = nuevo?.kind === "pago_en_linea" ? elegidos.filter((x) => tipos.find((t) => t.id === x)?.kind !== "pago_en_linea") : elegidos;
  return [...sinOtroEnLinea, id];
}

export function mismosIds(a: string[], b: string[]): boolean {
  return a.length === b.length && [...a].sort().join() === [...b].sort().join();
}

// ---------------------------------------------------------------------------------------------------------------
// Sugerencias para la cuenta de transferencia (HU-PAG-09): son ayudas, nunca una lista cerrada.
// ---------------------------------------------------------------------------------------------------------------

export type CatalogoDeEntidades = components["schemas"]["CatalogoEntidadesOut"];

/** Respaldo corto si el catálogo del servidor no carga: la fuente única es la API, el campo sigue admitiendo texto libre. */
export const CATALOGO_DE_RESPALDO: CatalogoDeEntidades = localized(() => ({
  bancos: ["Bancolombia", "Davivienda", "BBVA", "Banco de Bogotá"],
  billeteras: ["Nequi", "Daviplata"],
  tipos_de_cuenta: [i18nT("Savings"), i18nT("Checking")],
  tipos_de_documento: ["CC", "NIT", "CE", i18nT("Passport"), "TI"],
}));

/** Banco o billetera, sin repetir. */
export function entidadesSugeridas(c: CatalogoDeEntidades): string[] {
  return [...new Set([...c.bancos, ...c.billeteras])];
}

// ---------------------------------------------------------------------------------------------------------------
// Código QR de la cuenta (HU-PAG-09)
// ---------------------------------------------------------------------------------------------------------------

export const QR_TIPOS_ADMITIDOS = ["image/png", "image/jpeg", "image/webp"];
export const QR_MAX_BYTES = 2 * 1024 * 1024;

/** Por qué no sirve el archivo antes de subirlo, o `null`. El servidor repite estas reglas. */
export function problemaDelArchivoQr(archivo: { name: string; type: string; size: number }): string | null {
  const nombre = archivo.name ? quoted(archivo.name) : i18nT("The file");
  if (archivo.size === 0) return i18nT("{nombre} is empty.", { nombre });
  if (!QR_TIPOS_ADMITIDOS.includes(archivo.type)) return i18nT("{nombre} isn't a PNG, JPEG or WEBP image.", { nombre });
  if (archivo.size > QR_MAX_BYTES) return i18nT("{nombre} is larger than 2 MB.", { nombre });
  return null;
}

const MOTIVO_QR: Record<string, string> = localized(() => ({
  formato: i18nT("The QR code must be a PNG, JPEG or WEBP image."),
  muy_grande: i18nT("The QR code is larger than 2 MB."),
  vacio: i18nT("The file is empty."),
}));

/** Texto para quien sube el QR: el motivo conocido por `code`, si no el mensaje del servidor, si no uno genérico. */
export function motivoDeErrorQr(status: number, code: string | null | undefined, mensaje?: string | null): string {
  if (code && MOTIVO_QR[code]) return MOTIVO_QR[code];
  if (status === 403) return i18nT("Only the business owner can upload or remove the QR code.");
  if (status === 404) return i18nT("This account no longer exists or has no QR code.");
  return mensaje || i18nT("Couldn't save the QR code.");
}

export type ResultadoQr<T = undefined> = { ok: true; datos: T } | { ok: false; status: number; mensaje: string };

async function leerError(res: Response): Promise<ResultadoQr<never>> {
  const data = (await res.json().catch(() => null)) as { error?: { code?: string; message?: string } | string; code?: string } | null;
  const error = data?.error;
  const code = typeof error === "object" ? error?.code : data?.code;
  const mensaje = typeof error === "object" ? error?.message : error;
  return { ok: false, status: res.status, mensaje: motivoDeErrorQr(res.status, code, mensaje) };
}

const rutaQr = (id: string) => `/api/pack/payments/types/${id}/qr`;

/** Sube o reemplaza el QR de una cuenta ya creada (multipart, campo `file`). */
export async function subirQr(id: string, archivo: File): Promise<ResultadoQr<TipoDePago>> {
  const problema = problemaDelArchivoQr(archivo);
  if (problema) return { ok: false, status: 400, mensaje: problema };
  const form = new FormData();
  form.set("file", archivo, archivo.name);
  try {
    const res = await fetch(rutaQr(id), { method: "PUT", body: form });
    if (!res.ok) return await leerError(res);
    return { ok: true, datos: (await res.json()) as TipoDePago };
  } catch {
    return { ok: false, status: 0, mensaje: i18nT("Couldn't reach the server. Try again.") };
  }
}

export async function quitarQr(id: string): Promise<ResultadoQr> {
  try {
    const res = await fetch(rutaQr(id), { method: "DELETE" });
    if (!res.ok && res.status !== 204) return await leerError(res);
    return { ok: true, datos: undefined };
  } catch {
    return { ok: false, status: 0, mensaje: i18nT("Couldn't reach the server. Try again.") };
  }
}

/** URL firmada de corta vida para mostrar el QR; `expires_in` en segundos. */
export async function urlDelQr(id: string): Promise<ResultadoQr<{ url: string; expires_in: number }>> {
  try {
    const res = await fetch(rutaQr(id));
    if (!res.ok) return await leerError(res);
    return { ok: true, datos: (await res.json()) as { url: string; expires_in: number } };
  } catch {
    return { ok: false, status: 0, mensaje: i18nT("Couldn't load the QR code.") };
  }
}

/** Cuándo pedir otra URL: antes de que caduque la actual (con 30 s de margen y nunca menos de 15 s). */
export function msParaRenovar(expiresIn: number): number {
  return Math.max(15, expiresIn - 30) * 1000;
}
