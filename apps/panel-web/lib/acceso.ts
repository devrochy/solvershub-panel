import { localized, t } from "@/lib/i18n";

/**
 * Acceso sin sesión (HU-SH-06): definir la contraseña desde el enlace de la invitación
 * (ADR-0121) y recuperarla con el código por correo (ADR-0098). Lógica pura: validación y
 * mensajes en lenguaje claro. Las páginas solo la usan.
 */

/** Largo máximo del token que acepta la API (`AcceptInvitationRequest.token`). */
const MAX_TOKEN = 200;
const FORMA_DEL_TOKEN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.[A-Za-z0-9_-]{16,}$/i;

/**
 * Token del enlace `/invitacion#<token>`. Va en el fragmento para que no llegue a los logs del
 * proxy (ADR-0121): la página lo lee del navegador. Devuelve null si falta o no tiene la forma.
 */
export function tokenDelFragmento(hash: string | null | undefined): string | null {
  let crudo = (hash ?? "").replace(/^#/, "").trim();
  if (!crudo || crudo.length > MAX_TOKEN * 3) return null;
  try {
    crudo = decodeURIComponent(crudo);
  } catch {
    return null;
  }
  if (crudo.length > MAX_TOKEN || !FORMA_DEL_TOKEN.test(crudo)) return null;
  return crudo;
}

/** Donde el script de la página deja el fragmento crudo antes de borrarlo de la URL. */
export const VARIABLE_DEL_TOKEN = "__shInvitacionToken";

/**
 * Script en línea de `/invitacion`: corre al parsear el HTML, antes de hidratar React. Guarda el
 * fragmento en `window` y lo borra de la barra de direcciones y del historial (`replaceState`),
 * así el `#token` no queda a la vista ni en la entrada del historial.
 */
export const SCRIPT_QUE_GUARDA_EL_TOKEN = `(function(){try{var h=window.location.hash;if(h&&h.length>1){window.${VARIABLE_DEL_TOKEN}=h;window.history.replaceState(null,"",window.location.pathname+window.location.search);}}catch(e){}})();`;

export const LARGO_MINIMO_CONTRASENA = 8;

/** Error de la contraseña nueva (mínimo 8 y confirmada), o null si sirve. */
export function errorDeContrasenaNueva(clave: string, confirmacion: string): string | null {
  if (clave.length < LARGO_MINIMO_CONTRASENA) {
    return t("The password must be at least {LARGO_MINIMO_CONTRASENA} characters.", { LARGO_MINIMO_CONTRASENA });
  }
  if (clave !== confirmacion) return t("The two passwords don't match.");
  return null;
}

export type ResultadoDelCanje = "enlace_invalido" | "cuenta_existente" | "bloqueado" | "error";

/** Qué pasó con el canje, por el código HTTP de la API. */
export function resultadoDelCanje(status: number): ResultadoDelCanje {
  if (status === 400) return "enlace_invalido";
  if (status === 409) return "cuenta_existente";
  if (status === 429) return "bloqueado";
  return "error";
}

export const MENSAJE_DEL_CANJE: Record<ResultadoDelCanje, string> = localized(() => ({
  enlace_invalido:
    t("The link isn't valid or was already used. If you already set your password, sign in; if not, ask whoever signed you up for a new link."),
  cuenta_existente:
    t("You already have an account with this email. Sign in with your password (or recover it) and accept the invitation in the panel."),
  bloqueado: t("Too many attempts. Wait a few minutes and try again."),
  error: t("Couldn't save your password. Try again in a few minutes."),
}));

// Alfabeto del código de recuperación (ADR-0098): sin 0/O ni 1/I/L.
const CODIGO_DE_RECUPERACION = /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{8}$/;

/** Normaliza lo que escribe la persona (mayúsculas, sin espacios ni guiones). */
export function normalizarCodigo(codigo: string): string {
  return codigo.toUpperCase().replace(/[\s-]+/g, "");
}

export function codigoValido(codigo: string): boolean {
  return CODIGO_DE_RECUPERACION.test(normalizarCodigo(codigo));
}

/** Mensaje de error al pedir el código de recuperación (la API responde 202 siempre; esto es solo para fallas). */
export function mensajeDelPedidoDeCodigo(status: number): string {
  if (status === 429) return MENSAJE_DEL_CANJE.bloqueado;
  return t("We couldn't send the code right now. Try again in a few minutes.");
}

/** Mensaje de error al aplicar el código de recuperación. */
export function mensajeDelReset(status: number): string {
  if (status === 400) return t("The code isn't valid or has expired. Request a new one.");
  if (status === 422) return t("The password must be at least {LARGO_MINIMO_CONTRASENA} characters.", { LARGO_MINIMO_CONTRASENA });
  if (status === 429) return MENSAJE_DEL_CANJE.bloqueado;
  return t("Couldn't change the password. Try again in a few minutes.");
}
