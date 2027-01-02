import { timingSafeEqual } from "node:crypto";

import { rutaInternaSegura } from "@/lib/ruta-segura";

/** Cookies del flujo OAuth que deja la API en el start (anti-CSRF y destino). */
export const OAUTH_COOKIES = ["oauth_state", "oauth_next", "oauth_conn"] as const;

export const DESTINO_DE_CALENDARIO = "/calendar";

/** Las pantallas desde las que se conecta una cuenta de Google: solo a ellas se vuelve. */
const PANTALLAS = /^\/(calendar|connections)(\/|$)/;

/** La ruta del panel a la que vuelve el flujo, o `null` si no es una de las permitidas. */
export function destinoDeCalendario(valor: string | null | undefined): string | null {
  const ruta = rutaInternaSegura(valor);
  if (!ruta) return null;
  // Se decide sobre la ruta ya normalizada: `/calendar/../x` no es una pantalla de Agenda.
  const url = new URL(ruta, "http://panel.invalid");
  return PANTALLAS.test(url.pathname) ? `${url.pathname}${url.search}${url.hash}` : null;
}

/** El destino que respondió la API, reducido a una ruta del panel (el host lo pone el panel). */
export function destinoDeLaApi(location: string): string | null {
  try {
    const url = new URL(location, "http://panel.invalid");
    return destinoDeCalendario(`${url.pathname}${url.search}${url.hash}`);
  } catch {
    return null;
  }
}

/** La pantalla de autorización de Google es la única salida externa del flujo. */
export function esAutorizacionDeGoogle(location: string): boolean {
  try {
    const url = new URL(location);
    return url.origin === "https://accounts.google.com" && !url.username && !url.password;
  } catch {
    return false;
  }
}

/** El `state` que trae el retorno tiene que ser el que dejó el inicio en este navegador. */
export function stateValido(recibido: string | null, esperado: string | undefined): boolean {
  if (!recibido || !esperado) return false;
  const a = Buffer.from(recibido);
  const b = Buffer.from(esperado);
  return a.length === b.length && timingSafeEqual(a, b);
}
