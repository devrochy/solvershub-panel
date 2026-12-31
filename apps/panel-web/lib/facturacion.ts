/**
 * Facturación por negocio (SPEC-58, ADR-0221, HU-FAC-05). Tipos de la API `/pack/invoicing`, el
 * vocabulario de la bandeja y los helpers de filtros y permisos. Lógica pura: las páginas solo la usan.
 *
 * Los tipos de respuesta salen del OpenAPI del backend (`schema.d.ts`, `npm run api:types`).
 */
import { etiquetaTipoDocumento } from "@/lib/clientes";
import type { components } from "@/lib/api/schema";
import type { StatusMap } from "@/components/domain/status-badge";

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

export const ESTADO_DE_COMPROBANTE: StatusMap = {
  pendiente_aprobacion: { label: "Por aprobar", variant: "warning" },
  esperando_datos: { label: "Esperando datos", variant: "warning" },
  requiere_revision: { label: "Requiere revisión", variant: "danger" },
  rechazada: { label: "Rechazada", variant: "danger" },
  emitiendo: { label: "Emitiendo", variant: "accent" },
  emitida: { label: "Emitida", variant: "success" },
  descartada: { label: "Descartada", variant: "neutral" },
};

export const ENTREGA_DE_COMPROBANTE: StatusMap = {
  pendiente: { label: "Por enviar", variant: "neutral" },
  reintentar: { label: "Reintentando", variant: "warning" },
  entregada: { label: "Enviada", variant: "success" },
  fallida: { label: "No se pudo enviar", variant: "danger" },
  en_pagina: { label: "Disponible en la página del pedido", variant: "success" },
};

export const TIPOS_DE_DOCUMENTO = [
  { value: "comprobante_interno", label: "Comprobante interno" },
  { value: "factura_electronica", label: "Factura electrónica" },
  { value: "documento_prueba", label: "Documento de prueba" },
] as const;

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

export const ACCIONES: Record<string, string> = {
  approve: "Aprobar y emitir",
  discard: "Descartar",
  retry: "Reintentar",
  verify: "Consultar al proveedor",
  complete_data: "Completar datos",
  final_consumer: "Emitir a consumidor final",
  resend: "Reenviar al cliente",
  download: "Descargar",
};

/** Tipos de documento que acepta el servidor (`datos_cliente.TIPOS_DOCUMENTO`), con la etiqueta de la ficha del cliente. */
const TIPOS_DE_IDENTIFICACION = ["cc", "nit", "ce", "pasaporte", "otro"].map((valor) => ({
  valor,
  etiqueta: etiquetaTipoDocumento(valor),
}));

/** Etiquetas de los datos del cliente que se piden para facturar. Con `opciones`, se elige de una lista. */
export const CAMPOS_DEL_CLIENTE: { clave: string; etiqueta: string; opciones?: { valor: string; etiqueta: string }[] }[] = [
  { clave: "name", etiqueta: "Nombre o razón social" },
  { clave: "tax_id_type", etiqueta: "Tipo de documento", opciones: TIPOS_DE_IDENTIFICACION },
  { clave: "tax_id", etiqueta: "Número de documento" },
  { clave: "email", etiqueta: "Correo" },
  { clave: "address", etiqueta: "Dirección" },
  { clave: "phone", etiqueta: "Teléfono" },
];

/** Un dato del cliente como se lee: la etiqueta de la opción elegida, el texto, o «—» si falta. */
export function valorDelCampo(campo: (typeof CAMPOS_DEL_CLIENTE)[number], valor: string | null | undefined): string {
  return campo.opciones?.find((o) => o.valor === valor)?.etiqueta ?? (valor || "—");
}

/** Lo que falta para emitir, en palabras del negocio (el servidor manda las claves; `contact` = correo o teléfono). */
export function nombresDeFaltantes(claves: string[]): string {
  return claves
    .map((c) => (c === "contact" ? "correo o teléfono" : (CAMPOS_DEL_CLIENTE.find((x) => x.clave === c)?.etiqueta.toLowerCase() ?? c)))
    .join(", ");
}

export const MENSAJE_DE_ERROR_409 = "El documento cambió de estado: recarga la página y revisa.";

/** Texto del plazo para completar datos («vence en 2 d» / «venció»). */
export function plazoDeDatos(limite: string | null, vencido: boolean, ahora: Date = new Date()): string | null {
  if (!limite) return null;
  if (vencido) return "El plazo para completar los datos venció";
  const ms = new Date(limite).getTime() - ahora.getTime();
  if (Number.isNaN(ms)) return null;
  const horas = Math.max(0, Math.ceil(ms / 3_600_000));
  if (horas < 48) return `Quedan ${horas} h para completar los datos`;
  return `Quedan ${Math.ceil(horas / 24)} días para completar los datos`;
}
