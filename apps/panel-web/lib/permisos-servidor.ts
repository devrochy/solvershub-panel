import { apiFetch } from "@/lib/api/server";
import type { Me } from "@/lib/api/types";

/**
 * ¿La sesión puede escribir en esta sección? Misma regla que el servidor (`require(section, write=True)`): el master
 * siempre; los demás, con «Editar». Con «Ver» la pantalla no ofrece botones que la API va a rechazar.
 */
export function escribeEn(me: Pick<Me, "role" | "permissions">, seccion: string): boolean {
  return me.role === "master" || me.permissions?.[seccion] === "write";
}

export async function puedeEscribirEn(seccion: string): Promise<boolean> {
  const me = await apiFetch<Me>("/admin/me");
  // Sin saber el permiso (falló `/admin/me`) no se esconde nada: el servidor rechaza igual lo que no se puede.
  return me.ok ? escribeEn(me.data, seccion) : true;
}
