import { localeTag, localized, t } from "@/lib/i18n";

/**
 * Etiquetas legibles en español (HU-UI-02). Fuente única para estados,
 * canales, roles, motivos de escalación y claves de permisos: ninguna vista
 * muestra el enum crudo.
 */

export const CANAL: Record<string, string> = localized(() => ({
  whatsapp: "WhatsApp",
  whatsapp_cloud: "WhatsApp Cloud",
  whatsapp_waweb: "WhatsApp Web (QR)",
  instagram: "Instagram",
  messenger: "Messenger",
  facebook: "Facebook",
  telegram: "Telegram",
  email: t("Email"),
  sms: "SMS",
  webchat: t("Web chat"),
  web: "Web",
  manual: "Manual",
}));

export const CITA: Record<string, string> = localized(() => ({
  scheduled: t("Booked"),
  cancelled: t("Canceled"),
  completed: t("Completed"),
  no_show: t("No-show||asistio"),
  tentative: t("Tentative"),
  pending: t("Pending"),
}));

export const ROL: Record<string, string> = localized(() => ({
  master: "Master",
  owner: t("Owner"),
  propietario: t("Owner||propietario"),
  gestor: t("Collector"),
  colaborador: t("Collaborator"),
  collaborator: t("Collaborator"),
  tester: "Tester",
}));

/**
 * Motivos de escalación (HU-UX-17). Las claves son los códigos cerrados que expone la API
 * (`reason_code`); la API ya manda `reason_label`, y este catálogo es el respaldo.
 */
export const ESCALACION: Record<string, string> = localized(() => ({
  solicitud_cliente: t("Customer request"),
  queja: t("Complaint"),
  fuera_de_alcance: t("Out of scope"),
  intentos_fallidos: t("Failed attempts"),
  monto_alto: t("High amount"),
  palabra_clave: t("Asked to talk to a person"),
  accion_habilidad: t("A skill's action"),
  regla_negocio: t("Business rule"),
  verificacion: t("Unverified reply"),
  frase_prohibida: t("Phrase banned by the personality"),
  falla_ia: t("AI assistant failure"),
  rechazo_ia: t("The assistant couldn't reply"),
  envio_fallido: t("Couldn't send the message"),
  sin_resolver: t("Several unresolved turns"),
  limite_iteraciones: t("The assistant didn't reach an answer"),
  // HU-BILL-20: sin crédito ni colchón, el turno corta y la conversación pasa a una persona.
  creditos_agotados: t("Plan credit ran out"),
  otro: t("Other"),
}));

/** Motivos crudos que guarda el sistema y su código (respaldo si la API no manda `reason_code`). */
const ESCALACION_CRUDO: Record<string, string> = {
  keyword: "palabra_clave",
  llm_error: "falla_ia",
  llm_refusal: "rechazo_ia",
  persona_forbidden_phrase: "frase_prohibida",
  send_failed: "envio_fallido",
  turns_unresolved: "sin_resolver",
  max_iterations: "limite_iteraciones",
  guardrail: "verificacion",
  creditos_agotados: "creditos_agotados",
};

/** Motivos que el modelo puede elegir en `escalate_to_human`. */
const ESCALACION_DE_TOOL = new Set([
  "solicitud_cliente",
  "queja",
  "fuera_de_alcance",
  "intentos_fallidos",
  "monto_alto",
]);

/** Motivos de riesgo (como en agent-sale: cliente molesto o venta grande): tono de advertencia. */
export const ESCALACION_RIESGO = new Set(["queja", "monto_alto"]);

export const SECCION: Record<string, string> = localized(() => ({
  devices: t("Devices||dispositivos"),
  access_alerts: t("Access alerts"),
  referidos: t("Referrals"),
  "pack_cobranza:suscripciones": t("Subscriptions"),
  "pack_cobranza:carteras": t("Portfolios"),
  "pack_cobranza:clientes": t("Customers"),
  "pack_cobranza:pagos": t("Payments"),
  "pack_cobranza:auditoria": t("Audit log"),
  "pack_commerce:pedidos": t("Orders"),
  "pack_commerce:catalogo": t("Catalog"),
  "pack_calendar:agenda": t("Scheduling"),
  conexiones: t("Connections"),
  colaboradores: t("Team"),
  conversaciones: t("Conversations"),
  configuracion: t("Settings"),
  // Claves reales de permisos del core (`/admin/me` → `permissions`).
  agents: t("Agents"),
  collaborators: t("Team"),
  connections: t("Connections"),
  conversations: t("Conversations"),
  costs: t("AI costs"),
  automatizaciones: t("Automations"),
  dashboard: t("Overview"),
  escalations: t("Escalations"),
  leads: t("Customers"),
  plan: t("Usage & plan||plan-y-consumo"),
  plugins: t("Skills"),
  settings: t("Settings"),
  tenants: t("Businesses"),
  qa: t("Tests"),
  // Depurador del turno (HU-AOS-28): ver entradas y salidas de las acciones, redactadas.
  observability: t("Observability"),
  pack_commerce: t("Commerce"),
  pack_payments: t("Payments"),
  pack_calendar: t("Calendar"),
  pack_cobranza: t("Collections"),
  pack_subscriptions: t("Subscriptions"),
  pack_inmobiliario: t("Real estate"),
  pack_personal: t("Personal assistant"),
  pack_knowledge: t("Knowledge"),
  "pack_subscriptions:suscripciones": t("Subscriptions"),
  pack_invoicing: t("Invoicing"),
  "pack_invoicing:config": t("Invoicing settings"),
}));

/** Nombre visible de cada pack, para las secciones `pack_<x>:<sección>` sin etiqueta propia. */
const PACK: Record<string, string> = localized(() => ({
  pack_calendar: t("Calendar"),
  pack_cobranza: t("Collections"),
  pack_commerce: t("Commerce"),
  pack_subscriptions: t("Subscriptions"),
  pack_invoicing: t("Invoicing"),
  pack_inmobiliario: t("Real estate"),
}));

/** Secciones de packs con tilde o nombre distinto de la clave. */
const SUBSECCION: Record<string, string> = localized(() => ({
  auditoria: t("Audit log"),
  conexion: t("Connection"),
  configuracion: t("Settings"),
  tipos: t("Appointment types"),
  kpis: "KPIs",
}));

function capitalizar(texto: string): string {
  const limpio = texto.replace(/[_-]+/g, " ").trim();
  if (!limpio) return texto;
  return limpio.charAt(0).toUpperCase() + limpio.slice(1);
}

/** Etiqueta de canal (fallback: el id tal cual). */
export function canalLabel(id: string | null | undefined): string {
  return (id && CANAL[id]) || id || t("Channel");
}

/** Etiqueta de estado de cita (fallback: capitalizado). */
export function citaLabel(estado: string | null | undefined): string {
  return (estado && CITA[estado]) || capitalizar(estado ?? "");
}

/** Etiqueta de rol (fallback: capitalizado). */
export function rolLabel(rol: string | null | undefined): string {
  return (rol && ROL[rol]) || capitalizar(rol ?? "");
}

/** Código cerrado de un motivo crudo (`Escalation.reason`), igual que el backend. */
export function escalacionCodigo(motivo: string | null | undefined): string {
  if (!motivo) return "otro";
  if (ESCALACION_CRUDO[motivo]) return ESCALACION_CRUDO[motivo];
  if (motivo.startsWith("tool:")) {
    const codigo = motivo.slice("tool:".length);
    return ESCALACION_DE_TOOL.has(codigo) ? codigo : "otro";
  }
  if (motivo.startsWith("plugin:")) return "accion_habilidad";
  if (motivo.startsWith("regla:")) return "regla_negocio";
  if (motivo.includes(": ")) return "verificacion";
  return "otro";
}

/**
 * Etiqueta de un motivo de escalación crudo, de respaldo cuando la API no manda
 * `reason_label`. `tool:<código>` usa la etiqueta del código (el texto libre de antes
 * queda como «Otro»), `plugin:<tool>` se lee como «Acción de <tool>» y `regla:<x>` lleva
 * el nombre de la regla, como en el backend.
 */
export function escalacionLabel(motivo: string | null | undefined): string {
  if (!motivo) return t("No reason");
  if (motivo.startsWith("plugin:")) {
    const tool = capitalizar(motivo.slice("plugin:".length));
    return tool ? t("{tool} action", { tool }) : ESCALACION.accion_habilidad;
  }
  if (motivo.startsWith("regla:")) {
    const regla = capitalizar(motivo.slice("regla:".length));
    return regla ? `${ESCALACION.regla_negocio}: ${regla}` : ESCALACION.regla_negocio;
  }
  return ESCALACION[escalacionCodigo(motivo)];
}

/** Etiqueta de clave de permiso/sección (fallback: humanizada). */
export function seccionLabel(clave: string | null | undefined): string {
  if (!clave) return t("No section");
  if (SECCION[clave]) return SECCION[clave];
  const match = /^(pack_[a-z]+):(.+)$/.exec(clave);
  if (!match) return capitalizar(clave);
  const [, pack, seccion] = match;
  const nombre = SUBSECCION[seccion] ?? capitalizar(seccion);
  return PACK[pack] ? `${PACK[pack]} · ${nombre}` : nombre;
}

/** Estado de un número en Meta (`status` de `GET /{waba}/phone_numbers`). */
export const ESTADO_NUMERO_META: Record<string, string> = localized(() => ({
  CONNECTED: t("Connected"),
  PENDING: t("Pending"),
  DISCONNECTED: t("Disconnected"),
  DELETED: t("Deleted||eliminado"),
  BANNED: t("Blocked"),
  FLAGGED: t("Flagged"),
  RESTRICTED: t("Restricted"),
  RATE_LIMITED: t("Send-limited"),
  MIGRATED: t("Migrated"),
  UNVERIFIED: t("Unverified"),
  UNKNOWN: t("Unknown"),
}));

/** Verificación del número por código (`code_verification_status`). */
export const VERIFICACION_NUMERO: Record<string, string> = localized(() => ({
  VERIFIED: t("Verified"),
  NOT_VERIFIED: t("Unverified"),
  EXPIRED: t("Expired code"),
}));

/** Calidad del número (`quality_rating`). */
export const CALIDAD_NUMERO: Record<string, string> = localized(() => ({
  GREEN: t("High"),
  YELLOW: t("Medium"),
  RED: t("Low"),
  UNKNOWN: t("No data||datos"),
  NA: t("No data||datos"),
}));

/** Etiqueta del estado de un número de Meta (fallback: capitalizado; vacío: "Sin dato"). */
export function estadoNumeroMetaLabel(estado: string | null | undefined): string {
  if (!estado) return t("No data");
  return ESTADO_NUMERO_META[estado] ?? capitalizar(estado.toLowerCase());
}

/** Etiqueta de la verificación por código de un número. */
export function verificacionNumeroLabel(estado: string | null | undefined): string {
  if (!estado) return t("No data");
  return VERIFICACION_NUMERO[estado] ?? capitalizar(estado.toLowerCase());
}

/** Etiqueta de la calidad de un número. */
export function calidadNumeroLabel(calidad: string | null | undefined): string {
  if (!calidad) return t("No data||datos");
  return CALIDAD_NUMERO[calidad] ?? capitalizar(calidad.toLowerCase());
}

/** Estado de un primer paso del onboarding (HU-SH-06). */
export const ESTADO_PASO: Record<string, string> = localized(() => ({
  pendiente: t("Pending"),
  en_curso: t("In progress"),
  completo: t("Done"),
}));

export function estadoPasoLabel(estado: string | null | undefined): string {
  if (!estado) return t("Pending");
  return ESTADO_PASO[estado] ?? capitalizar(estado);
}

/** Nombre visible de una habilidad (`pack_commerce` → «Comercio»), para no mostrar ids. */
export function habilidadLabel(id: string): string {
  return PACK[id] ?? capitalizar(id.replace(/^pack_/, ""));
}

/** Estado de una plantilla con opciones (SPEC-40, HU-OPC-06). */
export const ESTADO_PLANTILLA_OPCIONES: Record<string, string> = localized(() => ({
  draft: t("Draft"),
  published: t("Active"),
  retired: t("Taken down"),
}));

export function estadoPlantillaOpcionesLabel(estado: string | null | undefined): string {
  if (!estado) return t("No status");
  return ESTADO_PLANTILLA_OPCIONES[estado] ?? capitalizar(estado);
}

/** Estado de una plantilla de WhatsApp en Meta (`status`). */
export const ESTADO_PLANTILLA_META: Record<string, string> = localized(() => ({
  APPROVED: t("Approved||aprobada"),
  PENDING: t("In review"),
  REJECTED: t("Rejected"),
  PAUSED: t("Paused"),
  DISABLED: t("Disabled"),
  IN_APPEAL: t("In appeal"),
  PENDING_DELETION: t("Being deleted"),
  DELETED: t("Deleted"),
  LIMIT_EXCEEDED: t("Over the limit"),
}));

export function estadoPlantillaMetaLabel(estado: string | null | undefined): string {
  if (!estado) return t("No status");
  return ESTADO_PLANTILLA_META[estado] ?? capitalizar(estado.toLowerCase().replaceAll("_", " "));
}

/** Categoría de una plantilla de WhatsApp en Meta. */
export const CATEGORIA_PLANTILLA_META: Record<string, string> = localized(() => ({
  UTILITY: t("Utility"),
  MARKETING: "Marketing",
  AUTHENTICATION: t("Authentication"),
}));

export function categoriaPlantillaMetaLabel(categoria: string | null | undefined): string {
  if (!categoria) return t("No category");
  return CATEGORIA_PLANTILLA_META[categoria] ?? capitalizar(categoria.toLowerCase());
}

/** Idioma de una plantilla (`es_CO` → «Español (Colombia)»), con el código si el navegador no lo conoce. */
export function idiomaLabel(codigo: string | null | undefined): string {
  if (!codigo) return t("No language");
  try {
    const nombre = new Intl.DisplayNames([localeTag()], { type: "language" }).of(codigo.replace("_", "-"));
    return nombre ? capitalizar(nombre) : codigo;
  } catch {
    return codigo;
  }
}

/** Motivo de rechazo de una plantilla (`rejected_reason` de Meta), dicho para el dueño. */
export const RECHAZO_PLANTILLA_META: Record<string, string> = localized(() => ({
  INVALID_FORMAT: t("The format isn't valid"),
  TAG_CONTENT_MISMATCH: t("The text doesn't match the category"),
  INCORRECT_CATEGORY: t("The category doesn't match"),
  PROMOTIONAL: t("Meta considers it advertising"),
  ABUSIVE_CONTENT: t("Meta considers it abusive content"),
  SCAM: t("Meta considers it deceptive"),
}));

/** `NONE` (sin motivo) o vacío no dicen nada: `null`. Un motivo nuevo se muestra tal cual. */
export function rechazoPlantillaMetaLabel(motivo: string | null | undefined): string | null {
  if (!motivo || motivo === "NONE") return null;
  return RECHAZO_PLANTILLA_META[motivo] ?? motivo;
}

/** Resultado de «Probar conexión» del correo (HU-CONN-30/31): titular corto por código estable del backend. */
export const PRUEBA_CORREO: Record<string, string> = localized(() => ({
  ok: t("Arrived"),
  auth_requiere_app_password: t("An app password is required"),
  auth_invalida: t("Incorrect username or password"),
  host_no_resuelve: t("We couldn't find the server"),
  host_no_permitido: t("Invalid server"),
  puerto_no_permitido: t("Port not allowed"),
  puerto_bloqueado: t("We couldn't connect"),
  tls_fallo: t("Secure connection failed"),
  remitente_rechazado: t("Sender not authorized"),
  remitente_invalido: t("Invalid username or sender"),
  tiempo_agotado: t("The server took too long"),
  demasiadas_pruebas: t("Too many tests in a row"),
  envio_fallo: t("Couldn't send the email"),
}));
