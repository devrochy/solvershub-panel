import type { ConnectionsConsole } from "@/lib/api/types";
import { formatNumber, formatUsd } from "@/lib/format";

/**
 * Consola de conexiones (HU-AOS-23): reglas puras de presentación. Sin JSX ni fetch.
 */

export type ConexionConsola = ConnectionsConsole["items"][number];
export type AgenteConsola = ConexionConsola["agents"][number];
type Tono = "success" | "warning" | "danger" | "info" | "neutral";

/** Campo de la vista de credenciales de una conexión (GET .../credentials). */
export type CampoCredencial = {
  name: string;
  label: string;
  value?: string | null;
  secret: boolean;
  configured: boolean;
  platform?: boolean;
};

const SALUD: Record<ConexionConsola["health"], { label: string; tono: Tono }> = {
  ok: { label: "Sana", tono: "success" },
  degraded: { label: "Degradada", tono: "warning" },
  error: { label: "Con error", tono: "danger" },
  paused: { label: "Pausada", tono: "neutral" },
  pending: { label: "Alta sin terminar", tono: "info" },
};

export function saludDeConexion(health: ConexionConsola["health"]): { label: string; tono: Tono } {
  return SALUD[health];
}

/** «v3» si corre en la release activa; «v4 en la próxima versión» si todavía no entró. */
export function versionDeAgente(a: Pick<AgenteConsola, "release_version" | "latest_version">): string {
  if (a.release_version != null) {
    return a.latest_version != null && a.latest_version > a.release_version
      ? `v${a.release_version} (hay v${a.latest_version})`
      : `v${a.release_version}`;
  }
  if (a.latest_version != null) return `v${a.latest_version} en la próxima versión`;
  return "sin versión publicada";
}

/** Conversacionales (llevan Coordinador y agentes) e integraciones (de todo el negocio). */
export function separarConexiones(items: ConexionConsola[]): {
  canales: ConexionConsola[];
  integraciones: ConexionConsola[];
} {
  return {
    canales: items.filter((c) => c.conversational),
    integraciones: items.filter((c) => !c.conversational),
  };
}

/** Alcance de la pausa, junto al botón y en la confirmación (lo pidió el dueño tras confundirse en test). */
export const TEXTO_ALCANCE_PAUSA =
  "Pausa solo este canal; los demás canales del negocio siguen atendiendo.";

/** ¿Es el chat web? Su pausa es el mismo interruptor que Configuración → Chat web. */
export function esChatWeb(c: Pick<ConexionConsola, "type_id">): boolean {
  return c.type_id === "webchat";
}

/** Texto de la confirmación de pausa: en Meta alcanza a todos los números de la cuenta. */
export function textoConfirmarPausa(c: Pick<ConexionConsola, "pause_scope" | "label" | "type_id">): string {
  if (c.pause_scope === "meta_account") {
    return `Se pausa la cuenta de Meta de «${c.label}»: alcanza a todos los números de esa cuenta. Lo que entre se guarda sin respuesta hasta que la reactives. ${TEXTO_ALCANCE_PAUSA}`;
  }
  if (esChatWeb(c)) {
    return `El chat web deja de responder: quien abra el chat verá que está en pausa y no podrá escribir hasta que lo reanudes. Es el mismo interruptor de Configuración → Chat web. ${TEXTO_ALCANCE_PAUSA}`;
  }
  return `La conexión «${c.label}» deja de responder: lo que entre se guarda sin respuesta y no sale nada por ella hasta que la reactives. ${TEXTO_ALCANCE_PAUSA}`;
}

/**
 * ¿La consola ofrece pausar o reanudar? Solo con permiso de edición y donde la pausa detiene de
 * verdad: la cuenta de Meta y las conexiones sin cuenta (manuales, WhatsApp Web y chat web).
 */
export function puedePausar(
  c: Pick<ConexionConsola, "pausable" | "meta_connection_id" | "pause_scope">,
  canEdit: boolean,
): boolean {
  if (!canEdit || !c.pausable) return false;
  if (c.pause_scope === "meta_account") return c.meta_connection_id != null;
  return c.pause_scope === "connection";
}

/**
 * Qué hace el alta al elegir una tarjeta del catálogo. El destino sale de un mapa por `type.id`
 * del panel y no de `type.url`: `setup_url()` del backend devuelve rutas del panel clásico
 * (`/admin/...`) o nada (Instagram, Messenger), y el clásico todavía las usa (HU-UX-09).
 */
export type DestinoAlta =
  | { tipo: "formulario" }
  | { tipo: "navegar"; href: string }
  // WhatsApp vía Twilio (ADR-0186): el alta guiada en tres pasos va dentro del mismo diálogo.
  | { tipo: "twilio" }
  // Telegram (ADR-0199): el alta con el token de @BotFather también va dentro del diálogo.
  | { tipo: "telegram" }
  // Correo SMTP (HU-CONN-31, SPEC-56): el asistente por pasos con el catálogo de proveedores va en el mismo diálogo.
  | { tipo: "correo" }
  // Navegación dura (`<a>`/`location`): el inicio del OAuth no se pre-carga con el router (HU-CAL-07).
  | { tipo: "externo"; href: string };

/** Alta de una cuenta de Google Calendar: vuelve a la Agenda con sus agendas abiertas (HU-CAL-08). */
export const ALTA_GOOGLE_CALENDAR = `/api/calendar/oauth?next=${encodeURIComponent("/calendario?ajustes=agendas")}`;

/** Flujo de alta del panel nuevo por tipo (los manuales con formulario no necesitan ruta). */
export const RUTA_DE_ALTA: Record<string, string> = {
  whatsapp_meta: "/conexiones/whatsapp",
  whatsapp_waweb: "/conexiones/waweb",
  messenger_meta: "/conexiones/messenger",
  instagram_meta: "/conexiones/instagram",
  webchat: "/conexiones/chat-web",
  // Cuentas Wompi del negocio (ADR-0190): no es un canal, es la pantalla donde se guardan las llaves.
  wompi_payments: "/configuracion?seccion=pagos",
};

export function destinoDeAlta(type: {
  id: string;
  available: boolean;
  setup_kind: string;
  has_schema: boolean;
}): DestinoAlta | null {
  if (!type.available) return null;
  // Antes del formulario genérico: `email_smtp` también es manual, pero se conecta con el asistente.
  if (type.id === "email_smtp") return { tipo: "correo" };
  if (type.setup_kind === "manual" && type.has_schema) return { tipo: "formulario" };
  if (type.id === "whatsapp_twilio") return { tipo: "twilio" };
  if (type.id === "telegram") return { tipo: "telegram" };
  if (type.id === "google_calendar") return { tipo: "externo", href: ALTA_GOOGLE_CALENDAR };
  const href = RUTA_DE_ALTA[type.id];
  return href ? { tipo: "navegar", href } : null;
}

/** Lo que atendió en 7 días, en palabras del negocio: «9 conversaciones · 42 respuestas». */
export function actividadDeLaSemana(u: ConexionConsola["usage_7d"]): string {
  if (u.turns === 0 && u.conversations === 0) return "Sin actividad";
  const conversaciones = u.conversations === 1 ? "1 conversación" : `${formatNumber(u.conversations)} conversaciones`;
  const respuestas = u.turns === 1 ? "1 respuesta" : `${formatNumber(u.turns)} respuestas`;
  return `${conversaciones} · ${respuestas}`;
}

/** Lo que atiende una conexión sin especialistas (HU-AOS-95, D-78): el Coordinador recibe y capta leads. */
export const TEXTO_ATIENDE_COORDINADOR = "Atendiendo con el Coordinador (recepción y captura de leads)";

/** Quién atiende: el principal primero; sin especialistas, el Coordinador; las integraciones no llevan agentes. */
export function agentesDeLaConexion(c: Pick<ConexionConsola, "agents" | "conversational"> & { coordinator?: ConexionConsola["coordinator"] }): string {
  if (!c.conversational) return "—";
  const habilitados = c.agents.filter((a) => a.enabled);
  if (habilitados.length === 0) return c.coordinator?.enabled ? "Coordinador (recepción y leads)" : "Sin agentes";
  return [...habilitados].sort((a, b) => Number(b.is_default) - Number(a.is_default)).map((a) => a.name).join(", ");
}

export function resumenConsumo(u: ConexionConsola["usage_7d"]): string {
  const partes = [
    `${formatNumber(u.turns)} turnos`,
    `${formatNumber(u.conversations)} conversaciones`,
    `${formatNumber(u.input_tokens + u.output_tokens)} tokens`,
  ];
  // Costo de proveedor (IA): `formatUsd`, no el dinero del negocio.
  if (u.cost_usd != null) partes.push(`${formatUsd(u.cost_usd, 2)} de IA`);
  return partes.join(" · ");
}
