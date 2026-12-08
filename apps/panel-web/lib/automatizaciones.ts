import type { Me } from "@/lib/api/types";

/** Escribe en Automatizaciones el master y quien tiene `write` en esa sección (el colaborador lee por defecto). */
export function puedeEditarAutomatizaciones(me: Me | null | undefined): boolean {
  return Boolean(me && (me.role === "master" || me.permissions?.automatizaciones === "write"));
}
