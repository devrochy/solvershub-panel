import { localized, t } from "@/lib/i18n";

/**
 * Plataforma (PLT): textos en palabras para Negocios, Alta automática, App de Meta y Crons.
 */

const MESES_CORTOS = ["ene.", "feb.", "mar.", "abr.", "may.", "jun.", "jul.", "ago.", "sept.", "oct.", "nov.", "dic."];
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

/** «12 de oct.»; una fecha sin hora (`2026-10-12`) se lee tal cual. */
export function diaEnPalabras(valor: string | null | undefined): string {
  if (!valor) return "—";
  const soloDia = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valor);
  if (soloDia) return t("{MESES_CORTOS} {soloDia}", { soloDia: Number(soloDia[3]), MESES_CORTOS: MESES_CORTOS[Number(soloDia[2]) - 1] });
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return valor;
  return t("{MESES_CORTOS} {date}", { date: fecha.getDate(), MESES_CORTOS: MESES_CORTOS[fecha.getMonth()] });
}

/** Versión de un documento legal: «2026-10» → «octubre de 2026»; otra, tal cual. */
export function versionEnPalabras(version: string): string {
  const m = /^(\d{4})-(\d{2})$/.exec(version);
  return m ? t("{MESES} {m}", { MESES: MESES[Number(m[2]) - 1], m: m[1] }) : version;
}

/**
 * Cómo arreglar un chequeo de la App de Meta (PLT-07). La revisión de la plataforma no manda
 * `repair_action`: el arreglo sale de la clave del chequeo (`core/gateway/meta_production_readiness.py`).
 */
const ARREGLOS: Record<string, string> = localized(() => ({
  meta_app_configured: t("Set META_APP_ID, META_APP_SECRET and META_CONFIG_ID in the API variables (Coolify) and redeploy."),
  prod_secret_differs_from_dev: t("Use a different app secret in production than in development: generate it in Meta for Developers and change it in Coolify."),
  webhook_handshake: t("Check that the API's public URL responds over HTTPS and that the webhook verification token matches Meta's."),
  app_subscriptions_complete: t("In Meta for Developers › Webhooks, subscribe the app to the missing WhatsApp fields."),
  token_keys_configured: t("Check TOKEN_MASTER_KEYS and TOKEN_ACTIVE_KEY_ID in Coolify: the active key must exist and be 32 bytes in base64."),
  worker_heartbeat_and_dlq: t("Check that the background workers are running and clear the failed messages in Settings › Failed messages."),
  rls_forced: t("Some tables lack isolation between businesses: run the pending migrations and check the database's row-level security."),
  rls_tests_pass: t("Run the tenant isolation tests and fix the failing ones before going to production."),
  no_secret_leak_in_templates: t("Remove values that look like secrets or internal variables from the templates."),
  connections_health: t("Open Connections and fix the WhatsApp connections with red checks."),
}));

export function comoArreglar(key: string): string | null {
  return ARREGLOS[key] ?? null;
}
