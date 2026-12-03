/**
 * Facturación por negocio (SPEC-58, ADR-0221, HU-FAC-05). Tipos de la API `/pack/invoicing`, el
 * vocabulario de la bandeja y los helpers de filtros y permisos. Lógica pura: las páginas solo la usan.
 *
 * Los tipos se escriben a mano mientras el backend (agent-core#1029) no está en `develop`: el
 * `schema.d.ts` se genera desde `origin/develop`. Al mergear, se pueden reemplazar por
 * `components["schemas"]["InvoiceItem"]` y compañía sin tocar a los consumidores.
 */
import type { StatusMap } from "@/components/domain/status-badge";

export type Entrega = {
  state: string;
  label: string;
  error: string | null;
  error_label: string | null;
  delivered_at: string | null;
};

export type Comprobante = {
  id: string;
  status: string;
  status_label: string;
  reason: string | null;
  reason_label: string | null;
  document_type: string | null;
  document_label: string;
  number: string | null;
  order_number: string | null;
  customer_name: string | null;
  total: string | number;
  currency: string;
  created_at: string;
  issued_at: string | null;
  data_deadline: string | null;
  data_overdue: boolean;
  delivery: Entrega | null;
  actions: string[];
};

export type ListaDeComprobantes = { items: Comprobante[]; total: number; counts: Record<string, number> };

export type LineaDeComprobante = { description: string; quantity: string | number; unit_price: string | number; line_total: string | number };

export type DetalleDeComprobante = Comprobante & {
  subtotal: string | number;
  discount: string | number;
  tax: string | number;
  lines: LineaDeComprobante[];
  customer_data: Record<string, string>;
  missing: string[];
  rejection: string | null;
  verified: boolean;
  has_pdf: boolean;
  has_xml: boolean;
};

export type AjustesDeFacturacion = {
  enabled: boolean;
  mode: string;
  tax_id_type: string | null;
  tax_id: string | null;
  legal_name: string | null;
  tax_regime: string | null;
  address: string | null;
  billing_email: string | null;
  prefix: string;
  vat_responsible: boolean;
  vat_rate: string | number;
  provider: string | null;
  credential_hints: Record<string, string>;
  allow_final_consumer: boolean;
  data_deadline_hours: number;
  delivery_message: string | null;
  missing: string[];
  document_kind: string;
};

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

/** Etiquetas de los datos del cliente que se piden para facturar. */
export const CAMPOS_DEL_CLIENTE: { clave: string; etiqueta: string }[] = [
  { clave: "name", etiqueta: "Nombre o razón social" },
  { clave: "tax_id", etiqueta: "Número de documento" },
  { clave: "email", etiqueta: "Correo" },
  { clave: "address", etiqueta: "Dirección" },
  { clave: "phone", etiqueta: "Teléfono" },
];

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
