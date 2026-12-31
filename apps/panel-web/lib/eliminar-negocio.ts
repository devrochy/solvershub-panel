import { t } from "@/lib/i18n";

/**
 * Eliminar un negocio (borrado físico, invariante 8). agent-core solo purga negocios
 * suspendidos (`tenants.status = 'suspended'`, agent-core #408): con el negocio activo
 * la API responde 409 `tenant_not_suspended`.
 */

/** Solo un negocio desactivado (suspendido por el ciclo de vida) se puede eliminar. */
export function sePuedeEliminar(status: string): boolean {
  return status === "suspended";
}

export const AVISO_DESACTIVAR_PRIMERO =
  () => t("To delete a business, you first have to deactivate it. Deactivate it and then type the confirmation phrase.");

export const MENSAJE_NO_SUSPENDIDO =
  () => t("Not deleted: the business is still active. Deactivate it first and try again.");

/** Mensaje para el usuario a partir del error de la API (código estable + texto del core). */
export function mensajeErrorNegocio(error: { code?: string; error: string }): string {
  if (error.code === "tenant_not_suspended") return MENSAJE_NO_SUSPENDIDO();
  return error.error;
}
