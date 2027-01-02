/**
 * Catálogo unificado de mensajes (ADR-0178, pista D0): lógica pura de la pantalla «Mensajes». La API solo lista
 * (`GET /mensajes/catalogo`); aquí se traduce lo que devuelve a lo que ve el dueño y se arma el enlace al editor
 * de origen de cada mensaje. Nada de esto decide permisos: eso lo hace el backend por sección.
 */
import type { FuenteDeMensaje, MensajeDelCatalogo, MensajeOmitido } from "@/lib/api/types";
import { canalLabel, habilidadLabel } from "@/lib/labels";
import { EVENTO } from "@/lib/plantillas";
import { localized, t as i18nT } from "@/lib/i18n";

export type TipoDeMensaje = MensajeDelCatalogo["tipo"];

export const TIPOS: readonly TipoDeMensaje[] = ["meta", "evento", "opciones", "texto_pack", "guardado"];

const TIPO_LABEL: Record<TipoDeMensaje, string> = localized(() => ({
  meta: i18nT("WhatsApp template"),
  evento: i18nT("Event notification"),
  opciones: i18nT("Template with options"),
  texto_pack: i18nT("Skill text"),
  guardado: i18nT("Saved message"),
}));

const TIPO_AYUDA: Record<TipoDeMensaje, string> = localized(() => ({
  meta: i18nT("Meta-approved templates to message a customer outside the 24 hours."),
  evento: i18nT("Which template goes out when an event happens (a charge, an appointment) and its fallback text."),
  opciones: i18nT("Messages with buttons that run an action of your assistant."),
  texto_pack: i18nT("The texts your skills (schedule, subscriptions, commerce) send to the customer."),
  guardado: i18nT("Quick replies you save to reuse in your conversations."),
}));

export function tipoLabel(tipo: string): string {
  return TIPO_LABEL[tipo as TipoDeMensaje] ?? tipo;
}

export function tipoAyuda(tipo: string): string {
  return TIPO_AYUDA[tipo as TipoDeMensaje] ?? "";
}

/** Pestañas del filtro: «Todos» y un tipo por cada uno que tenga mensajes o se pueda ver. */
export function tiposVisibles(mensajes: readonly MensajeDelCatalogo[], omitidas: readonly MensajeOmitido[]): TipoDeMensaje[] {
  const ocultos = new Set(omitidas.map((o) => o.tipo));
  return TIPOS.filter((t) => !ocultos.has(t) || mensajes.some((m) => m.tipo === t));
}

export function filtrarPorTipo(mensajes: readonly MensajeDelCatalogo[], tipo: string): MensajeDelCatalogo[] {
  return tipo === "todos" ? [...mensajes] : mensajes.filter((m) => m.tipo === tipo);
}

export function contarPorTipo(mensajes: readonly MensajeDelCatalogo[]): Record<string, number> {
  const cuentas: Record<string, number> = {};
  for (const m of mensajes) cuentas[m.tipo] = (cuentas[m.tipo] ?? 0) + 1;
  return cuentas;
}

// ------------------------------------------------------------------ estado
export type TonoDeEstado = "success" | "warning" | "danger" | "info" | "neutral";

const ESTADO_META: Record<string, [string, TonoDeEstado]> = localized(() => ({
  APPROVED: [i18nT("Approved||aprobada"), "success"],
  PENDING: [i18nT("In review"), "info"],
  IN_APPEAL: [i18nT("In appeal"), "info"],
  DRAFT: [i18nT("Draft"), "neutral"],
  REJECTED: [i18nT("Rejected"), "danger"],
  PAUSED: [i18nT("Paused"), "warning"],
  DISABLED: [i18nT("Disabled"), "danger"],
  FLAGGED: [i18nT("Flagged||marcada"), "warning"],
  LIMIT_EXCEEDED: [i18nT("Limit exceeded"), "warning"],
  DELETED: [i18nT("Deleted"), "neutral"],
  PENDING_DELETION: [i18nT("Being deleted"), "neutral"],
  ARCHIVED: [i18nT("Archived||archivada"), "neutral"],
}));

const ESTADO_PROPIO: Record<string, [string, TonoDeEstado]> = localized(() => ({
  // evento
  mapeado: [i18nT("With template"), "success"],
  sin_mapear: [i18nT("No template"), "neutral"],
  plantilla_no_aprobada: [i18nT("Template not approved"), "warning"],
  // opciones
  draft: [i18nT("Draft"), "neutral"],
  published: [i18nT("Active"), "success"],
  retired: [i18nT("Taken down"), "warning"],
  // texto de habilidad
  por_defecto: [i18nT("Default text"), "neutral"],
  personalizado: [i18nT("Customized"), "info"],
  config_invalida: [i18nT("Invalid configuration"), "danger"],
  // mensaje guardado (`borrador` ya no choca: `draft` es de las plantillas con opciones)
  borrador: [i18nT("Draft"), "neutral"],
  activo: [i18nT("Active||activo"), "success"],
  archivado: [i18nT("Archived"), "neutral"],
}));

export function estadoDeMensaje(m: Pick<MensajeDelCatalogo, "tipo" | "estado">): { etiqueta: string; tono: TonoDeEstado } {
  const tabla = m.tipo === "meta" ? ESTADO_META : ESTADO_PROPIO;
  const hallado = tabla[m.estado];
  if (hallado) return { etiqueta: hallado[0], tono: hallado[1] };
  return { etiqueta: m.estado.replace(/_/g, " ").toLowerCase().replace(/^./, (c) => c.toUpperCase()), tono: "neutral" };
}

/** ¿Parece una clave técnica? `cobro_nuevo`, `subscription.charge_created`. */
const CLAVE = /^[a-z0-9]+([._-][a-z0-9]+)+$/;

/**
 * Una clave técnica en palabras (AGT-15): un evento conocido por su nombre
 * (`subscription.charge_created` → «Cargo de suscripción generado») y el resto sin guiones
 * (`cobro_nuevo` → «Cobro nuevo»).
 */
export function enPalabras(texto: string): string {
  if (EVENTO[texto]) return EVENTO[texto];
  if (!CLAVE.test(texto)) return texto;
  const plano = texto.replaceAll(/[._-]+/g, " ").trim();
  return plano.charAt(0).toUpperCase() + plano.slice(1);
}

const VARIABLES: Record<string, string> = localized(() => ({
  nombre: i18nT("customer name"),
  name: i18nT("customer name"),
  customer_name: i18nT("customer name"),
  nombre_cliente: i18nT("customer name"),
  cliente: i18nT("customer name"),
  negocio: i18nT("business name"),
  business_name: i18nT("business name"),
  monto: i18nT("amount"),
  amount: i18nT("amount"),
  valor: i18nT("amount"),
  fecha: i18nT("date"),
  date: i18nT("date"),
  hora: i18nT("time"),
  time: i18nT("time"),
  enlace: i18nT("link"),
  link: i18nT("link"),
  url: i18nT("link"),
  servicio: i18nT("service"),
  producto: i18nT("product"),
}));

/** De quién es un dato con punto: `cliente.nombre` → «nombre del cliente». */
const DUENOS: Record<string, string> = localized(() => ({
  cliente: i18nT("of the customer"),
  customer: i18nT("of the customer"),
  cargo: i18nT("of the charge"),
  cobro: i18nT("of the charge"),
  charge: i18nT("of the charge"),
  cita: i18nT("of the appointment"),
  appointment: i18nT("of the appointment"),
  negocio: i18nT("of the business"),
  pedido: i18nT("of the order"),
  order: i18nT("of the order"),
  suscripcion: i18nT("of the subscription"),
  subscription: i18nT("of the subscription"),
  plan: i18nT("of the plan"),
}));

/** Una variable en palabras: `{{1}}` → «dato 1»; `{{nombre}}` y `cliente.nombre` → «nombre del cliente». */
export function variableEnPalabras(variable: string): string {
  const limpia = variable.replaceAll(/[{}\s]/g, "");
  if (/^\d+$/.test(limpia)) return i18nT("{limpia} field", { limpia });
  const conocida = VARIABLES[limpia.toLowerCase()];
  if (conocida) return conocida;
  const [dueno, ...resto] = limpia.split(".");
  if (resto.length > 0 && DUENOS[dueno.toLowerCase()]) {
    const campo = resto.join(" ").replaceAll(/[_-]+/g, " ");
    return `${(VARIABLES[campo] ?? campo).replace(/ del cliente$| del negocio$/, "")} ${DUENOS[dueno.toLowerCase()]}`;
  }
  return limpia.replaceAll(/[._-]+/g, " ");
}

/** Una línea bajo el estado: categoría (Meta), plantilla mapeada (evento), estado en Meta (opciones) o la habilidad. */
export function detalleDeEstado(m: Pick<MensajeDelCatalogo, "tipo" | "estado_detalle">): string | null {
  if (!m.estado_detalle) return null;
  if (m.tipo === "meta") return i18nT("Category {estado_detalle}", { estado_detalle: m.estado_detalle.toLowerCase() });
  if (m.tipo === "evento") return i18nT("Template: {enPalabras}", { enPalabras: enPalabras(m.estado_detalle) });
  if (m.tipo === "opciones") return i18nT("On Meta: {etiqueta}", { etiqueta: estadoDeMensaje({ tipo: "meta", estado: m.estado_detalle }).etiqueta.toLowerCase() });
  return m.estado_detalle;
}

// ------------------------------------------------------------------ canales y variables
export function canalesLabel(canales: readonly string[]): string {
  return canales.length === 0 ? "—" : canales.map((c) => (c === "email" ? i18nT("Email") : canalLabel(c))).join(", ");
}

/** Nombre que se le muestra al dueño: la clave técnica de un evento o de un campo no se enseña sola. */
export function nombreDeMensaje(m: Pick<MensajeDelCatalogo, "tipo" | "nombre" | "clave" | "fuente">): string {
  if (m.tipo === "texto_pack" && m.fuente.plugin_id) return `${habilidadLabel(m.fuente.plugin_id)}: ${m.nombre}`;
  return enPalabras(m.nombre || m.clave);
}

// ------------------------------------------------------------------ enlace al editor
/** Editor de origen. Nulo si falta el dato para armarlo (no se inventa una ruta). */
export function enlaceAlEditor(fuente: FuenteDeMensaje): string | null {
  switch (fuente.editor) {
    case "meta":
      return fuente.connection_id ? `/connections/meta/${encodeURIComponent(fuente.connection_id)}/templates` : null;
    case "evento":
      return "/templates/events";
    case "opciones":
      return fuente.clave ? `/option-templates/${encodeURIComponent(fuente.clave)}` : null;
    case "texto_pack":
      return fuente.plugin_id ? `/skills/${encodeURIComponent(fuente.plugin_id)}` : null;
    default:
      // `guardado` todavía no tiene pantalla de edición en el panel: la fila queda sin enlace.
      return null;
  }
}

// ------------------------------------------------------------------ lo que no se muestra
export function motivoOmitido(o: MensajeOmitido): string {
  if (o.motivo === "bandera_apagada") {
    return i18nT("{tipoLabel}: the feature is turned off for this business.", { tipoLabel: tipoLabel(o.tipo) });
  }
  return i18nT("{tipoLabel}: your role doesn't have access to that section.", { tipoLabel: tipoLabel(o.tipo) });
}
