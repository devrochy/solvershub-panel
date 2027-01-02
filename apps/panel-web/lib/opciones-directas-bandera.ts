/**
 * Interruptor «Plantillas con opciones» por negocio (SPEC-40, ADR-0172, PR 10b).
 *
 * La bandera `opciones_directas.habilitada` nace apagada en cada negocio y solo la fija el master
 * (`GET|PUT /admin/platform/tenants/{id}/opciones-directas`). Aquí vive lo que no es de pantalla:
 * el cuerpo válido del BFF, los textos de las confirmaciones, el mensaje de cada error y el enlace
 * que lleva al interruptor desde el estado vacío del editor. Los textos están en lenguaje del dueño.
 */
import type { Me } from "@/lib/api/types";
import { localized, t } from "@/lib/i18n";

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Lo que el BFF acepta del navegador: exactamente `{habilitada: boolean}` (la API rechaza lo demás). */
export function cuerpoValido(cuerpo: unknown): { habilitada: boolean } | null {
  if (!cuerpo || typeof cuerpo !== "object" || Array.isArray(cuerpo)) return null;
  const c = cuerpo as Record<string, unknown>;
  if (Object.keys(c).length !== 1 || typeof c.habilitada !== "boolean") return null;
  return { habilitada: c.habilitada };
}

/** Solo el admin de plataforma (no el tester, el dueño ni un colaborador) ve y opera el interruptor. */
export function esMasterDePlataforma(me: Pick<Me, "role">): boolean {
  return me.role === "master";
}

export const TITULO = () => t("Templates with options");
export const DESCRIPCION =
  () => t("Messages with buttons that run an action when the customer taps them. Off by default in every business.");

export const ESTADO = localized(() => ({ encendida: t("On||encendidas"), apagada: t("Off||apagadas") } as const));

/** Qué se confirma al encender: qué habilita, la restricción de prueba y cómo se apaga. */
export function confirmarEncender(negocio: string) {
  return {
    title: t("Turn on templates with options in {negocio}?", { negocio }),
    description:
      t("This enables in this business: the template editor with options, the send tool for the business's agents, and button taps running actions without going through the assistant (no LLM). Turn them on only in test businesses until the real Meta test is complete. To turn them off, come back to this switch: it's immediate and there's nothing to clean up."),
    confirmLabel: t("Turn on"),
    destructive: false,
  };
}

/** Apagar es más liviano: avisa qué deja de pasar. */
export function confirmarApagar(negocio: string) {
  return {
    title: t("Turn off templates with options in {negocio}?", { negocio }),
    description:
      t("Buttons already sent stop running their action when the customer taps them, and the editor shows “not enabled” again. Saved templates are kept."),
    confirmLabel: t("Turn off"),
    destructive: false,
  };
}

export function avisoDeExito(habilitada: boolean, negocio: string): string {
  return habilitada
    ? t("Templates with options turned on in {negocio}.", { negocio })
    : t("Templates with options turned off in {negocio}.", { negocio });
}

/** Mensaje de un error de la API para el master, sin lenguaje técnico. `0` = no hubo respuesta. */
export function mensajeDeError(status: number): string {
  if (status === 401) return t("Your session ended. Sign in again.");
  if (status === 403) return t("You don't have permission for this: only the platform admin can turn templates with options on or off.");
  if (status === 404) return t("We couldn't find this business. It may have been deleted already: refresh the tenant list.");
  return t("Couldn't reach the server. Check your connection and try again.");
}

/** Los errores que reintentar no arregla (permiso, negocio inexistente, sesión). */
export function esReintentable(status: number): boolean {
  return status !== 401 && status !== 403 && status !== 404;
}

/**
 * Enlace del estado vacío del editor al interruptor del negocio actual (solo master). Abre Tenants
 * filtrado por el nombre del negocio y con su diálogo de acciones abierto. `null` para el resto.
 */
export function enlaceAlInterruptor(me: Pick<Me, "role" | "tenant">): string | null {
  if (!esMasterDePlataforma(me) || !me.tenant) return null;
  const qs = new URLSearchParams();
  if (me.tenant.name) qs.set("q", me.tenant.name);
  qs.set("abrir", me.tenant.id);
  return `/tenants?${qs.toString()}`;
}
