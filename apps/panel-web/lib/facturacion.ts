/**
 * Facturación por negocio (SPEC-58, ADR-0221, HU-FAC-05). Tipos de la API `/pack/invoicing`, el
 * vocabulario de la bandeja y los helpers de filtros y permisos. Lógica pura: las páginas solo la usan.
 *
 * Los tipos de respuesta salen del OpenAPI del backend (`schema.d.ts`, `npm run api:types`).
 */
import { etiquetaTipoDocumento } from "@/lib/clientes";
import type { components } from "@/lib/api/schema";
import type { StatusMap } from "@/components/domain/status-badge";
import { localized, localizedList, t } from "@/lib/i18n";

type Esquemas = components["schemas"];

export type Entrega = Esquemas["EntregaOut"];
export type Comprobante = Esquemas["InvoiceItem"];
export type ListaDeComprobantes = Esquemas["InvoiceList"];
export type LineaDeComprobante = Esquemas["InvoiceLine"];
export type DetalleDeComprobante = Esquemas["InvoiceDetail"];
export type AjustesDeFacturacion = Esquemas["InvoicingSettings"];

/** Estados en el orden en que importan: primero lo que necesita a una persona. */
export const ESTADOS_DE_COMPROBANTE = [
  "pendiente_aprobacion",
  "esperando_datos",
  "requiere_revision",
  "rechazada",
  "emitiendo",
  "emitida",
  "descartada",
] as const;

export const ESTADO_DE_COMPROBANTE: StatusMap = localized(() => ({
  pendiente_aprobacion: { label: t("To approve"), variant: "warning" },
  esperando_datos: { label: t("Waiting for details"), variant: "warning" },
  requiere_revision: { label: t("Needs review"), variant: "danger" },
  rechazada: { label: t("Rejected"), variant: "danger" },
  emitiendo: { label: t("Issuing"), variant: "accent" },
  emitida: { label: t("Issued"), variant: "success" },
  descartada: { label: t("Discarded"), variant: "neutral" },
}));

export const ENTREGA_DE_COMPROBANTE: StatusMap = localized(() => ({
  pendiente: { label: t("To send"), variant: "neutral" },
  reintentar: { label: t("Retrying"), variant: "warning" },
  entregada: { label: t("Sent||enviada"), variant: "success" },
  fallida: { label: t("Couldn't send"), variant: "danger" },
  en_pagina: { label: t("Available on the order page"), variant: "success" },
}));

export const TIPOS_DE_DOCUMENTO = localizedList(() => [
  { value: "comprobante_interno", label: t("Internal receipt") },
  { value: "factura_electronica", label: t("Electronic invoice") },
  { value: "documento_prueba", label: t("Test document") },
] as const);

export type FiltrosDeBandeja = {
  status?: string;
  document_type?: string;
  q?: string;
  customer?: string;
  date_from?: string;
  date_to?: string;
  page?: string;
};

export const POR_PAGINA = 25;

/** Query de la lista: solo lo que la persona eligió, con el límite y el desplazamiento de la página. */
export function consultaDeBandeja(f: FiltrosDeBandeja): URLSearchParams {
  const qs = new URLSearchParams();
  for (const clave of ["status", "document_type", "q", "customer", "date_from", "date_to"] as const) {
    const valor = f[clave]?.trim();
    if (valor) qs.set(clave, valor);
  }
  const pagina = Math.max(1, Number.parseInt(f.page ?? "1", 10) || 1);
  qs.set("limit", String(POR_PAGINA));
  qs.set("offset", String((pagina - 1) * POR_PAGINA));
  return qs;
}

/** Query de la exportación: los mismos filtros, sin paginar. */
export function consultaDeExportacion(f: FiltrosDeBandeja): URLSearchParams {
  const qs = new URLSearchParams();
  for (const clave of ["status", "document_type", "date_from", "date_to"] as const) {
    const valor = f[clave]?.trim();
    if (valor) qs.set(clave, valor);
  }
  return qs;
}

/** La bandeja y sus acciones piden `pack_invoicing`; la configuración, `pack_invoicing:config` y ser propietario. */
type Quien = { role?: string | null; tenant?: { role?: string | null } | null; permissions?: Record<string, string | null> | null };

export function esPropietario(me: Quien | null | undefined): boolean {
  return me?.tenant?.role === "owner";
}

export function puedeActuar(me: Quien | null | undefined): boolean {
  if (!me) return false;
  return actuaComoMaster(me) || esPropietario(me) || me.permissions?.["pack_invoicing"] === "write";
}

/** Un tester actúa como master en test (el servidor decide por el ambiente; aquí solo se ofrece la pantalla). */
export function actuaComoMaster(me: Quien | null | undefined): boolean {
  return me?.role === "master" || me?.role === "tester";
}

export function esPropietarioOMaster(me: Quien | null | undefined): boolean {
  return actuaComoMaster(me) || esPropietario(me);
}

/** Solo un admin de plataforma enciende o apaga la facturación hasta HU-QA-23 (el servidor lo exige). */
export function puedeEncender(me: Quien | null | undefined): boolean {
  return actuaComoMaster(me);
}

export const ACCIONES: Record<string, string> = localized(() => ({
  approve: t("Approve and issue"),
  discard: t("Discard"),
  retry: t("Retry"),
  verify: t("Check with the provider"),
  complete_data: t("Complete details"),
  final_consumer: t("Issue to final consumer"),
  resend: t("Resend to customer"),
  download: t("Download"),
}));

/** Tipos de documento que acepta el servidor (`datos_cliente.TIPOS_DOCUMENTO`), con la etiqueta de la ficha del cliente. */
const tiposDeIdentificacion = () =>
  ["cc", "nit", "ce", "pasaporte", "otro"].map((valor) => ({ valor, etiqueta: etiquetaTipoDocumento(valor) }));

/** Etiquetas de los datos del cliente que se piden para facturar. Con `opciones`, se elige de una lista. */
export const CAMPOS_DEL_CLIENTE: { clave: string; etiqueta: string; opciones?: { valor: string; etiqueta: string }[] }[] =
  localizedList(() => [
    { clave: "name", etiqueta: t("Name or legal business name") },
    { clave: "tax_id_type", etiqueta: t("Document type"), opciones: tiposDeIdentificacion() },
    { clave: "tax_id", etiqueta: t("Document number") },
    { clave: "email", etiqueta: t("Email") },
    { clave: "address", etiqueta: t("Address") },
    { clave: "phone", etiqueta: t("Phone") },
  ]);

/** Un dato del cliente como se lee: la etiqueta de la opción elegida, el texto, o «—» si falta. */
export function valorDelCampo(campo: (typeof CAMPOS_DEL_CLIENTE)[number], valor: string | null | undefined): string {
  return campo.opciones?.find((o) => o.valor === valor)?.etiqueta ?? (valor || "—");
}

/** Lo que falta para emitir, en palabras del negocio (el servidor manda las claves; `contact` = correo o teléfono). */
export function nombresDeFaltantes(claves: string[]): string {
  return claves
    .map((c) => (c === "contact" ? t("email or phone") : (CAMPOS_DEL_CLIENTE.find((x) => x.clave === c)?.etiqueta.toLowerCase() ?? c)))
    .join(", ");
}

export const MENSAJE_DE_ERROR_409 = () => t("The document's status changed: reload the page and check.");

/** Texto del plazo para completar datos («vence en 2 d» / «venció»). */
export function plazoDeDatos(limite: string | null, vencido: boolean, ahora: Date = new Date()): string | null {
  if (!limite) return null;
  if (vencido) return t("The deadline to complete the details has passed");
  const ms = new Date(limite).getTime() - ahora.getTime();
  if (Number.isNaN(ms)) return null;
  const horas = Math.max(0, Math.ceil(ms / 3_600_000));
  if (horas < 48) return t("{horas} h left to complete the details", { horas });
  return t("{ceil} days left to complete the details", { ceil: Math.ceil(horas / 24) });
}
