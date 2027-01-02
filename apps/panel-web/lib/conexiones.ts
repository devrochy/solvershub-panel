import type { ConnectionsConsole } from "@/lib/api/types";
import { formatNumber, formatUsd } from "@/lib/format";
import { localized, t } from "@/lib/i18n";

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

const SALUD: Record<ConexionConsola["health"], { label: string; tono: Tono }> = localized(() => ({
  ok: { label: t("Healthy"), tono: "success" },
  degraded: { label: t("Degraded"), tono: "warning" },
  error: { label: t("With error"), tono: "danger" },
  paused: { label: t("Paused"), tono: "neutral" },
  pending: { label: t("Setup unfinished"), tono: "info" },
}));

export function saludDeConexion(health: ConexionConsola["health"]): { label: string; tono: Tono } {
  return SALUD[health];
}

/** «v3» si corre en la release activa; «v4 en la próxima versión» si todavía no entró. */
export function versionDeAgente(a: Pick<AgenteConsola, "release_version" | "latest_version">): string {
  if (a.release_version != null) {
    return a.latest_version != null && a.latest_version > a.release_version
      ? t("v{release_version} (v{latest_version} available)", { release_version: a.release_version, latest_version: a.latest_version })
      : `v${a.release_version}`;
  }
  if (a.latest_version != null) return t("v{latest_version} in the next version", { latest_version: a.latest_version });
  return t("no published version");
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
  () => t("Pauses only this channel; the business's other channels keep replying.");

/** ¿Es el chat web? Su pausa es el mismo interruptor que Configuración → Chat web. */
export function esChatWeb(c: Pick<ConexionConsola, "type_id">): boolean {
  return c.type_id === "webchat";
}

/** Texto de la confirmación de pausa: en Meta alcanza a todos los números de la cuenta. */
export function textoConfirmarPausa(c: Pick<ConexionConsola, "pause_scope" | "label" | "type_id">): string {
  if (c.pause_scope === "meta_account") {
    return t("The Meta account of “{label}” will be paused: it affects every number in that account. Incoming messages are saved without a reply until you resume it. {TEXTO_ALCANCE_PAUSA}", { label: c.label, TEXTO_ALCANCE_PAUSA: TEXTO_ALCANCE_PAUSA() });
  }
  if (esChatWeb(c)) {
    return t("Web chat stops replying: whoever opens the chat will see it's paused and can't type until you resume it. It's the same switch as in Settings → Web chat. {TEXTO_ALCANCE_PAUSA}", { TEXTO_ALCANCE_PAUSA: TEXTO_ALCANCE_PAUSA() });
  }
  return t("The connection “{label}” stops replying: incoming messages are saved without a reply and nothing goes out through it until you resume it. {TEXTO_ALCANCE_PAUSA}", { label: c.label, TEXTO_ALCANCE_PAUSA: TEXTO_ALCANCE_PAUSA() });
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
export const ALTA_GOOGLE_CALENDAR = `/api/calendar/oauth?next=${encodeURIComponent("/calendar?ajustes=agendas")}`;

/** Flujo de alta del panel nuevo por tipo (los manuales con formulario no necesitan ruta). */
export const RUTA_DE_ALTA: Record<string, string> = {
  whatsapp_meta: "/connections/whatsapp",
  whatsapp_waweb: "/connections/waweb",
  messenger_meta: "/connections/messenger",
  instagram_meta: "/connections/instagram",
  webchat: "/connections/web-chat",
  // Cuentas Wompi del negocio (ADR-0190): no es un canal, es la pantalla donde se guardan las llaves.
  wompi_payments: "/settings?seccion=pagos",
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
  if (u.turns === 0 && u.conversations === 0) return t("No activity||actividad");
  const conversaciones = u.conversations === 1 ? t("1 conversation") : t("{number} conversations", { number: formatNumber(u.conversations) });
  const respuestas = u.turns === 1 ? t("1 reply") : t("{number} replies", { number: formatNumber(u.turns) });
  return `${conversaciones} · ${respuestas}`;
}

/** Lo que atiende una conexión sin especialistas (HU-AOS-95, D-78): el Coordinador recibe y capta leads. */
export const TEXTO_ATIENDE_COORDINADOR = () => t("Replying with the Coordinator (reception and lead capture)");

/** Quién atiende: el principal primero; sin especialistas, el Coordinador; las integraciones no llevan agentes. */
export function agentesDeLaConexion(c: Pick<ConexionConsola, "agents" | "conversational"> & { coordinator?: ConexionConsola["coordinator"] }): string {
  if (!c.conversational) return "—";
  const habilitados = c.agents.filter((a) => a.enabled);
  if (habilitados.length === 0) return c.coordinator?.enabled ? t("Coordinator (reception and leads)") : t("No agents");
  return [...habilitados].sort((a, b) => Number(b.is_default) - Number(a.is_default)).map((a) => a.name).join(", ");
}

export function resumenConsumo(u: ConexionConsola["usage_7d"]): string {
  const partes = [
    t("{number} turns", { number: formatNumber(u.turns) }),
    t("{number} conversations", { number: formatNumber(u.conversations) }),
    `${formatNumber(u.input_tokens + u.output_tokens)} tokens`,
  ];
  // Costo de proveedor (IA): `formatUsd`, no el dinero del negocio.
  if (u.cost_usd != null) partes.push(t("{usd} in AI", { usd: formatUsd(u.cost_usd, 2) }));
  return partes.join(" · ");
}
