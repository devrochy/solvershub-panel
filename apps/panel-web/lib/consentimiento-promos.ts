import type { Consentimiento } from "@/lib/api/types";
import { t } from "@/lib/i18n";

/** Orígenes de baja que deja el propio cliente (o Meta): no se deshacen desde la ficha (D-SPEC-33-9). */
const ORIGENES_DE_BAJA_DEL_CLIENTE = new Set(["palabra_de_baja", "meta_131050"]);

export const AVISO_SOLO_PROPIETARIO =
  () => t("Only the business owner can record that a customer agreed to receive promotions.");

export const AVISO_BAJA_DEL_CLIENTE =
  () => t("The customer asked to stop receiving promotions (or WhatsApp no longer delivers marketing to them). Only they can accept them again; it can't be marked from their profile.");

/** ¿La última fila es una baja pedida por el cliente o impuesta por Meta? Entonces no se ofrece reactivar. */
export function esBajaDelCliente(datos: Pick<Consentimiento, "estado" | "historial"> | null | undefined): boolean {
  const ultimo = datos?.historial[0];
  return datos?.estado === "revocado" && Boolean(ultimo && ORIGENES_DE_BAJA_DEL_CLIENTE.has(ultimo.origen));
}

/** Mensaje legible para un error al guardar el consentimiento (403 solo propietario; 409 baja del cliente). */
export function mensajeDeErrorAlGuardarConsentimiento(
  status: number | undefined,
  error?: string,
  code?: string,
): string {
  if (status === 403) return AVISO_SOLO_PROPIETARIO();
  if (status === 409 && code === "baja_del_cliente") return AVISO_BAJA_DEL_CLIENTE();
  return error && error.trim() ? error : t("Couldn't save the consent.");
}
