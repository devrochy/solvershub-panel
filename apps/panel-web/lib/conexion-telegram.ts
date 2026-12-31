import type { components } from "@/lib/api/schema";
import type { Me } from "@/lib/api/types";
import { localized, t } from "@/lib/i18n";

/**
 * Telegram en el panel (ADR-0199, D-74, HU-CONN-27): reglas puras del alta con el token de @BotFather y de la ficha
 * del bot. Sin JSX ni fetch.
 */

export type ConexionTelegram = components["schemas"]["ConexionTelegramOut"];
export type PruebaTelegram = components["schemas"]["TelegramPruebaOut"];

type Tono = "success" | "warning" | "danger" | "info" | "neutral";

/** Base del BFF de Telegram (`app/api/connections/telegram`). */
export const BFF_TELEGRAM = "/api/connections/telegram";

/**
 * Conectar, revisar, reparar, probar, cambiar el token y desconectar son del propietario o del master con Conexiones
 * en escritura, como el backend (`require_owner_or_master`). El resto ve la ficha en solo lectura.
 */
export function puedeEscribirTelegram(me: Pick<Me, "role" | "tenant" | "permissions">): boolean {
  return me.permissions?.connections === "write" && (me.role === "master" || me.tenant?.role === "owner");
}

// `<id del bot>:<secreto>`: lo que entrega @BotFather. Se revisa la forma antes de llamar a Telegram.
const TOKEN = /^\d{1,20}:[A-Za-z0-9_-]{20,128}$/;

/** Lo que se revisa antes de llamar al backend: hay token y tiene la forma `123456789:AAH…`. */
export function errorDeToken(token: string): string | undefined {
  const limpio = token.trim();
  if (!limpio) return t("Paste the token @BotFather gave you.");
  if (!TOKEN.test(limpio)) return t("The token looks like 123456789:AAH… (a number, a colon and letters). Copy it in full.");
  return undefined;
}

/** Mensajes de los `code` estables de `telegram_connections.py`. Si no hay, se usa el texto de la API. */
const ERRORES: Record<string, string> = localized(() => ({
  telegram_token_invalido: t("Telegram doesn't recognize that token. Copy it in full from @BotFather."),
  bot_en_otro_negocio: t("That bot is already connected to another business. Disconnect it there or create another bot in @BotFather."),
  webhook_ajeno: t("That bot already sends its messages to another address. Confirm that you want to replace it."),
  conexion_pausada: t("The connection is paused: resume it to do this."),
  otro_bot: t("That token belongs to another bot. To connect another bot, add it as a new connection."),
  chat_no_iniciado: t("That chat hasn't messaged the bot. Open it in Telegram, tap Start (/start) and test again."),
  token_revocado: t("Telegram rejected the bot token. Change it in Credentials."),
  telegram_unavailable: t("Telegram didn't respond. Try again in a few minutes."),
  telegram_webhook_no_registrado:
    t("The bot was saved, but Telegram didn't confirm the message address. Try again."),
  url_publica_no_https: t("This environment doesn't have a secure public address (https) to receive Telegram messages."),
  webhook_no_eliminado:
    t("Couldn't remove the bot's webhook in Telegram, so nothing was disconnected. Try again, or disconnect anyway."),
  too_many_tests: t("Wait a few seconds before sending another test."),
  daily_limit: t("You've already sent today's 10 tests. Try again tomorrow."),
  password_required: t("Enter your password to continue."),
  password_incorrect: t("The password is incorrect."),
}));

export function mensajeErrorTelegram(code: string | undefined, fallback: string): string {
  return (code && ERRORES[code]) || fallback;
}

/** La dirección a la que el bot ya mandaba sus mensajes (`details.webhook_url` del 409 `webhook_ajeno`). */
export function webhookAjeno(details: Record<string, unknown> | undefined): string | null {
  const url = details?.webhook_url;
  return typeof url === "string" && url ? url : null;
}

const ESTADOS: Record<string, { label: string; tono: Tono; detalle: string }> = localized(() => ({
  connected: { label: t("Working"), tono: "success", detalle: t("The bot receives and replies to messages through solvershub.") },
  pending: { label: t("Unfinished"), tono: "info", detalle: t("Setup didn't finish: check again or repair the webhook.") },
  degraded: {
    label: t("With warnings"),
    tono: "warning",
    detalle: t("Another system changed the bot's webhook, or Telegram couldn't deliver messages recently."),
  },
  revoked: {
    label: t("Not working"),
    tono: "danger",
    detalle: t("Telegram rejects the token (did you revoke it in @BotFather?): paste the new one in Credentials."),
  },
  error: { label: t("Not working"), tono: "danger", detalle: t("Telegram returned an error on the last check.") },
}));

/** Estado del bot en palabras, con su tono y qué hacer. */
export function estadoTelegram(status: string): { label: string; tono: Tono; detalle: string } {
  return ESTADOS[status] ?? { label: status || t("Not checked"), tono: "neutral", detalle: "" };
}

/** «@mi_bot» (o «Bot de Telegram» si todavía no se sabe el usuario). */
export function usuarioDeBot(username: string | null | undefined): string {
  const u = (username ?? "").trim().replace(/^@/, "");
  return u ? `@${u}` : t("Telegram bot");
}

/** Enlace para abrir el chat con el bot en Telegram (`https://t.me/<usuario>`), o `null` sin usuario. */
export function enlaceDeBot(username: string | null | undefined): string | null {
  const u = (username ?? "").trim().replace(/^@/, "");
  return /^[A-Za-z0-9_]{5,64}$/.test(u) ? `https://t.me/${u}` : null;
}

/** Aviso al terminar de desconectar (`webhook_quitado` de la respuesta). */
export function avisoDesconectadoTelegram(webhookQuitado: boolean): string {
  return webhookQuitado
    ? t("Bot disconnected. Its webhook was removed: Telegram stops sending messages to solvershub.")
    : t("Bot disconnected. Its webhook already pointed to another address or couldn't be removed: check it with @BotFather if needed.");
}

/** El id del chat de prueba: un número entero (los de usuarios son positivos). */
export function errorDeChatId(valor: string): string | undefined {
  const limpio = valor.trim();
  if (!limpio) return t("Enter the chat ID.");
  if (!/^-?\d{1,20}$/.test(limpio)) return t("The chat ID is a number, for example 123456789.");
  return undefined;
}

const BASE_BACKEND = "/admin/connections/telegram";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const POST_DE_CONEXION = new Set(["refresh", "webhooks", "test-message", "disconnect"]);

/**
 * Rutas del BFF (`/api/connections/telegram/**`) → ruta del backend (`/admin/connections/telegram/**`). Lista cerrada:
 * conectar y listar en la raíz, ver un bot por su id (UUID) y sus acciones con su método.
 */
export function rutaTelegramDeBackend(metodo: string, segmentos: readonly string[]): string | null {
  const m = metodo.toUpperCase();
  if (segmentos.length === 0) return m === "POST" || m === "GET" ? BASE_BACKEND : null;
  const [id, accion] = segmentos;
  if (!UUID.test(id)) return null;
  if (segmentos.length === 1) return m === "GET" ? `${BASE_BACKEND}/${id}` : null;
  if (segmentos.length !== 2) return null;
  if (m === "POST" && POST_DE_CONEXION.has(accion)) return `${BASE_BACKEND}/${id}/${accion}`;
  if (m === "PUT" && accion === "credentials") return `${BASE_BACKEND}/${id}/credentials`;
  return null;
}
