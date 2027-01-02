import type { IdentitySettings } from "@/lib/api/types";
import { quoted, t } from "@/lib/i18n";

/**
 * Cuerpo de `PUT /admin/settings/identity`. `bot_paused` solo viaja si el usuario movió el
 * interruptor: si no, el backend lo deja como está y guardar no deshace una pausa hecha
 * desde la barra superior mientras el formulario estaba abierto. `disabled_guardrails` tampoco viaja
 * (HU-CFG-14): las validaciones de cada módulo se apagan desde sus Ajustes, y ausente significa «no cambiar»,
 * así que guardar con una pantalla vieja no las revierte.
 */
export function cuerpoIdentidad(values: IdentitySettings, inicial: IdentitySettings) {
  // `out_of_hours_default_message`, `language` y `tono` son de solo lectura o están retirados: no
  // viajan en el PUT. `tono` se retiró con SPEC-37/ADR-0166 y el idioma se fija al crear el negocio.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { bot_paused, out_of_hours_default_message, language, tono, disabled_guardrails, ...resto } = values;
  return {
    ...resto,
    business_tz: values.timezone,
    ...(bot_paused !== inicial.bot_paused ? { bot_paused } : {}),
  };
}

/** El usuario puede pausar o reactivar el asistente si escribe en Configuración. */
export function puedeEditarAsistente(permissions: Record<string, unknown> | null | undefined): boolean {
  return permissions?.settings === "write";
}

/**
 * Ayuda del campo «Mensaje fuera de horario»: qué recibe el cliente si escribe fuera del
 * horario de atención (adenda 2026-10-18 de ADR-0051 en agent-core).
 */
export function ayudaFueraDeHorario(
  mensaje: string,
  porDefecto: string,
  hayHorario: boolean,
): string {
  if (!hayHorario) {
    return t("Without business hours, the assistant always replies and this message isn't used.");
  }
  if (mensaje.trim()) {
    return t("Outside business hours, the customer gets this message every time they write, without going through the AI. {assistant_name} is replaced with the assistant's name.");
  }
  const aviso = porDefecto.trim() ? `: ${quoted(porDefecto.trim())}` : "";
  return t("Empty: outside business hours, the customer gets the default message once per conversation every 12 hours{aviso}", { aviso });
}
