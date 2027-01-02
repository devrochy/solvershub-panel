import { t } from "@/lib/i18n";

/**
 * PIN de verificación en dos pasos de un número de WhatsApp (registro en la Cloud API).
 * Vacío = que el backend use el PIN guardado o genere uno; si no, exactamente 6 dígitos (0-9).
 */
export function parsePin(raw: string): { pin: string | null } | { error: string } {
  const value = raw.trim();
  if (value === "") return { pin: null };
  if (!/^[0-9]{6}$/.test(value)) return { error: t("The PIN must be 6 digits.") };
  return { pin: value };
}
