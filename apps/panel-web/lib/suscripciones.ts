import type { SubscriptionProviderSettings } from "@/lib/api/types";
import { t } from "@/lib/i18n";

/** Texto del estado del proveedor de suscripciones del negocio. */
export function textoEstado(s: SubscriptionProviderSettings): string {
  if (s.estado === "ok") {
    const label = s.habilitados.find((h) => h.id === s.efectivo)?.label ?? s.efectivo ?? "";
    return t("Plans are charged with {label}.", { label });
  }
  return s.mensaje;
}

/**
 * ¿Hay algo que decidir? La tarjeta de Configuración solo aparece cuando el negocio puede elegir entre
 * varias habilidades de cobro o cuando la elección está ambigua o inválida; con una sola habilidad el
 * estado es informativo y no se muestra.
 */
export function hayQueElegirProveedor(s: SubscriptionProviderSettings): boolean {
  if (s.estado === "sin_proveedor") return false;
  return s.habilitados.length > 1 || s.estado === "ambiguo" || s.estado === "invalido";
}
