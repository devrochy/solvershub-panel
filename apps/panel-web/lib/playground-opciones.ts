/**
 * Probar plantillas con opciones en el playground, sin Meta (SPEC-40, ADR-0172, pista B2): lógica pura.
 * El mensaje del backend trae `interactive` con la forma del mensaje interactivo de WhatsApp que arma
 * `kernel/opciones/mapeo.a_interactivo` (`body` en texto, `buttons` o `button` + `rows`, con los ids firmados
 * que `POST /tap` recibe). Aquí solo se lee, se valida y se explica el resultado del toque en español.
 */
import type { PlaygroundMensaje } from "@/lib/api/types";
import { CODIGO_BANDERA_APAGADA, type ErrorDeApi } from "@/lib/plantillas-opciones";
import { t } from "@/lib/i18n";

export type OpcionDelMensaje = { id: string; titulo: string };

export type InteractivoLeido = {
  tipo: "botones" | "lista";
  cuerpo: string;
  pie: string | null;
  /** Texto del botón que abre la lista (solo `lista`). */
  boton: string | null;
  opciones: OpcionDelMensaje[];
};

/** Un botón de plantilla con opciones: `opt:`, `optc:` (confirmar) o `optn:` (cancelar), como `payload.es_de_opciones`. */
const PAYLOAD = /^(opt|optc|optn):[^\s]{1,250}$/;

export const esPayloadDeOpciones = (valor: unknown): valor is string => typeof valor === "string" && valor.length <= 256 && PAYLOAD.test(valor);

function esObjeto(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === "object" && !Array.isArray(v);
}

function leerOpciones(v: unknown): OpcionDelMensaje[] {
  if (!Array.isArray(v)) return [];
  return v.flatMap((o) => (esObjeto(o) && typeof o.id === "string" && typeof o.title === "string" ? [{ id: o.id, titulo: o.title }] : []));
}

/** `null` si el mensaje no es interactivo o no tiene opciones tocables (se pinta como texto). */
export function leerInteractivo(interactive: PlaygroundMensaje["interactive"] | undefined): InteractivoLeido | null {
  if (!esObjeto(interactive)) return null;
  const lista = interactive.type === "list";
  const opciones = leerOpciones(lista ? interactive.rows : interactive.buttons);
  if (opciones.length === 0) return null;
  return {
    tipo: lista ? "lista" : "botones",
    cuerpo: typeof interactive.body === "string" ? interactive.body : "",
    pie: typeof interactive.footer === "string" && interactive.footer ? interactive.footer : null,
    boton: lista && typeof interactive.button === "string" ? interactive.button : null,
    opciones,
  };
}

export type Tono = "info" | "warning" | "danger";
export type AvisoDeToque = { tono: Tono; texto: string };

/**
 * Qué explicarle al dueño de un toque. `null` cuando salió bien y el resultado ya se ve en el chat (`ok` con
 * mensajes, o la petición de confirmación, que trae sus propios botones). Un `ok` sin mensajes o cualquier
 * `outcome` descartado nunca queda en silencio.
 */
export function avisoDeToque(outcome: string, mensajes: number): AvisoDeToque | null {
  switch (outcome) {
    case "ok":
      return mensajes > 0 ? null : { tono: "info", texto: t("The action ran, but the template has no reply to show.") };
    case "confirm_requested":
      return mensajes > 0 ? null : { tono: "info", texto: t("Confirmation of the action was requested.") };
    case "tool_error":
      return { tono: "danger", texto: t("The action failed to run. The test customer gets the template's error message; the cause is in the audit log.") };
    case "denied":
      return { tono: "warning", texto: t("The agent isn't allowed to run that action: check that the skill is enabled and has a binding in Settings → Skills.") };
    case "args_drift":
      return { tono: "warning", texto: t("The data changed since the message was sent, so the action didn't run. Send the template again.") };
    case "cancelled":
      return { tono: "info", texto: t("You canceled the action: nothing ran.") };
    case "expired":
      return { tono: "warning", texto: t("That option has expired. Send the template again to retry the test.") };
    case "retired":
      return { tono: "warning", texto: t("The template was retired and no longer runs actions. Publish it again.") };
    case "duplicate":
      return { tono: "info", texto: t("That option was already used (each send runs only once). Send the template again to retry the test.") };
    case "in_progress":
      return { tono: "info", texto: t("The action is still running. Wait a few seconds and check the chat.") };
    case "unconfirmed":
      return { tono: "warning", texto: t("The action still needs confirmation: tap “Confirm” in the confirmation message.") };
    case "bad_signature":
    case "unknown_send":
    case "foreign_conversation":
      return { tono: "warning", texto: t("The button was discarded: it doesn't belong to this conversation or was modified. Nothing ran.") };
    default:
      return { tono: "danger", texto: t("Couldn't handle the tap. Try again; if it keeps happening, check the server log.") };
  }
}

/** Texto claro de un fallo de `/options` o `/tap` (404, 403, 409, 422 y 5xx de la API), con qué hacer después. */
export function mensajeDeErrorPlayground(e: Pick<ErrorDeApi, "status" | "code" | "mensaje">): string {
  if (e.status === 404 && e.code === CODIGO_BANDERA_APAGADA) {
    return t("Templates with options aren't enabled in this business, so they can't be sent or tapped. A master enables them from Tenants → Actions.");
  }
  if (e.status === 401) return t("Your session expired. Sign in again.");
  if (e.status === 403) return t("Only the owner or a master with write permission on Connections can test templates with options.");
  switch (e.code) {
    case "not_found":
      return t("The template no longer exists. Refresh the list and choose another.");
    case "no_publicada":
      return t("Publish the template before testing it: only the published version is sent.");
    case "pausada":
      return t("The assistant is paused and doesn't send messages. Resume it and try again.");
    case "contexto_incompleto":
      return t("Test customer details are missing to build the message (for example their name).");
    case "payload_invalido":
      return t("That button isn't from a template with options.");
    case "conversacion_no_encontrada":
      return t("The test conversation doesn't exist. Restart the test and send the template again.");
    case "invalid_connection":
      return t("The chosen connection can't be used for testing. Choose another.");
    default:
      return e.status >= 500 || e.status === 0 ? t("Couldn't complete the test. Try again in a few minutes.") : e.mensaje;
  }
}
