import { apiFetch } from "@/lib/api/server";
import type { Me } from "@/lib/api/types";

/** Secciones de Cobranza cuya escritura exige la API por separado (ADR-0063). */
export type SeccionDeCobranza = "carteras" | "clientes" | "promesas" | "gestores" | "reglas";

/**
 * ¿La sesión puede escribir en esta sección de Cobranza? La subsección manda sobre el pack completo, como en el
 * servidor. Solo decide qué acciones se ofrecen: con «Ver» no se muestran (la API las rechaza igual).
 */
export function escribeEnCobranza(me: Pick<Me, "role" | "permissions">, seccion: SeccionDeCobranza): boolean {
  if (me.role === "master") return true;
  const permisos = (me.permissions ?? {}) as Record<string, string | null | undefined>;
  const clave = `pack_cobranza:${seccion}`;
  return (clave in permisos ? permisos[clave] : permisos.pack_cobranza) === "write";
}

/** Lo mismo, leyendo la sesión: si no se pudo leer, la pantalla queda en solo lectura. */
export async function puedeEscribirCobranza(seccion: SeccionDeCobranza): Promise<boolean> {
  const me = await apiFetch<Me>("/admin/me");
  return me.ok && escribeEnCobranza(me.data, seccion);
}
