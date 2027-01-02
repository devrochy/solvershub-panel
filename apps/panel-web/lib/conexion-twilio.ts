import type { components } from "@/lib/api/schema";
import type { Me } from "@/lib/api/types";
import { localeTag, localized, t } from "@/lib/i18n";

/**
 * WhatsApp vía Twilio en el panel (ADR-0186, HU-CONN-11 y HU-CONN-13): reglas puras del alta guiada y de la
 * ficha. Sin JSX ni fetch.
 */

export type ConexionTwilio = components["schemas"]["ConexionTwilioOut"];
export type DescubrirTwilio = components["schemas"]["TwilioDescubrirOut"];
export type SenderTwilio = components["schemas"]["TwilioSenderOut"];
export type CostosTwilio = components["schemas"]["TwilioCostosOut"];
export type CapacidadesTwilio = components["schemas"]["TwilioCapacidadesOut"];
export type ResultadoPruebaTwilio = components["schemas"]["TwilioPruebaEstadoOut"];
export type PlantillaTwilio = components["schemas"]["TwilioPlantillaOut"];
export type PlantillaTwilioIn = components["schemas"]["TwilioPlantillaIn"];

type Tono = "success" | "warning" | "danger" | "info" | "neutral";

/** Base del BFF de Twilio (`app/api/connections/twilio`). */
export const BFF_TWILIO = "/api/connections/twilio";

/**
 * Escribir (descubrir, conectar, refrescar, re-registrar, probar y rotar) es del propietario o del master con
 * Conexiones en escritura, como el backend (`require_owner_or_master`). El resto ve la ficha en solo lectura.
 */
export function puedeEscribirTwilio(me: Pick<Me, "role" | "tenant" | "permissions">): boolean {
  return me.permissions?.connections === "write" && (me.role === "master" || me.tenant?.role === "owner");
}

const SID_DE_CUENTA = /^AC[0-9a-f]{32}$/i;
const SID_DE_MENSAJE = /^(SM|MM)[0-9a-f]{32}$/;

/** Lo que se revisa antes de llamar a Twilio: el SID tiene forma `AC…` de 34 caracteres y hay token. */
export function erroresDeCredenciales(accountSid: string, authToken: string): { account_sid?: string; auth_token?: string } {
  const errores: { account_sid?: string; auth_token?: string } = {};
  const sid = accountSid.trim();
  if (!sid) errores.account_sid = t("Paste the Account SID of your Twilio account.");
  else if (!SID_DE_CUENTA.test(sid)) errores.account_sid = t("The Account SID starts with “AC” and has 34 characters.");
  if (!authToken.trim()) errores.auth_token = t("Paste the Auth Token from the same account.");
  return errores;
}

/** Mensajes de los `code` estables de `twilio_connections.py`. Si no hay, se usa el texto de la API. */
const ERRORES: Record<string, string> = localized(() => ({
  twilio_credentials_invalid: t("Twilio didn't accept the Account SID or Auth Token. Copy them again from the Twilio console."),
  twilio_account_suspended: t("The Twilio account is suspended or closed: activate it in Twilio and try again."),
  cuenta_en_otro_negocio: t("That Twilio account is already connected to another solvershub business."),
  sender_ya_conectado: t("That number is already connected to another solvershub business."),
  sender_not_found: t("Twilio no longer has that number in the account. Go back to the previous step and choose another."),
  sender_not_online: t("That number isn't online in Twilio yet: finish registering it in the Twilio console."),
  webhook_overwrite_not_confirmed: t("The number already sends its messages to another address. Confirm that you want to replace it."),
  conexion_pausada: t("The connection is paused: resume it to do this."),
  fuera_de_ventana:
    t("WhatsApp only allows sending text if that number messaged the business in the last 24 h. Message from that phone first and test again."),
  numero_invalido: t("That number isn't valid. Enter it with the country code, for example +57 300 123 4567."),
  too_many_tests: t("Wait a few seconds before sending another test."),
  daily_limit: t("You've already sent today's 10 tests. Try again tomorrow."),
  twilio_unavailable: t("Twilio didn't respond. Try again in a few minutes."),
  webhooks_no_restaurados:
    t("Couldn't restore the number's previous webhooks, so nothing was disconnected. Try again, or disconnect without restoring them."),
  join_code_invalido: t("The join code is the words that follow “join”, for example cloud-forgotten."),
  sandbox_webhook_manual:
    t("In the Sandbox the addresses are pasted by hand into the Twilio console (Sandbox settings): copy them from Receiving messages."),
  sandbox_otra_cuenta: t("This sandbox belongs to another Twilio account. To use another account, connect its sandbox separately."),
  no_aplica_sandbox: t("In the Sandbox only Twilio's preapproved templates work: use Sync to bring them in."),
  no_es_sandbox: t("This connection isn't from the Twilio Sandbox."),
  nombre_en_uso: t("There's already a template with that name on this connection. Use another name."),
  plantilla_sin_crear: t("The template doesn't exist in Twilio yet: create it again with the same name."),
  sync_rate_limited: t("You synced a moment ago. Wait a minute and try again."),
  password_required: t("Enter your password to continue."),
  password_incorrect: t("The password is incorrect."),
}));

export function mensajeErrorTwilio(code: string | undefined, fallback: string): string {
  return (code && ERRORES[code]) || fallback;
}

const ESTADOS: Record<string, { label: string; tono: Tono; detalle: string }> = localized(() => ({
  connected: { label: t("Working"), tono: "success", detalle: t("The number receives and sends messages through solvershub.") },
  pending: { label: t("Unfinished"), tono: "info", detalle: t("Setup didn't finish: check again or register the webhooks again.") },
  degraded: {
    label: t("With warnings"),
    tono: "warning",
    detalle: t("The number isn't online in Twilio or its webhooks no longer point to solvershub."),
  },
  revoked: {
    label: t("Not working"),
    tono: "danger",
    detalle: t("Twilio rejects the credentials or the account isn't active: change them in Credentials."),
  },
  error: { label: t("Not working"), tono: "danger", detalle: t("Twilio returned an error on the last check.") },
}));

/** Estado de la conexión de Twilio en palabras, con su tono y qué hacer. */
export function estadoTwilio(status: string, modo?: string): { label: string; tono: Tono; detalle: string } {
  if (modo === MODO_SANDBOX && status === "pending") {
    return {
      label: t("One step left"),
      tono: "info",
      detalle:
        t("Paste the two addresses from Receiving messages into the Twilio console and message the sandbox: it starts working with the first message."),
    };
  }
  return ESTADOS[status] ?? { label: status || t("Not checked"), tono: "neutral", detalle: "" };
}

/** Modo Sandbox de WhatsApp de Twilio (HU-CONN-20): número compartido, solo en el entorno de pruebas. */
export const MODO_SANDBOX = "sandbox";

export function esSandbox(c: Pick<ConexionTwilio, "modo">): boolean {
  return c.modo === MODO_SANDBOX;
}

const JOIN_CODE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** El código de unión es opcional en el alta; si viene, en minúsculas, números y guiones (máx. 64). */
export function errorDeJoinCode(codigo: string): string | undefined {
  const limpio = codigo.trim().toLowerCase();
  if (!limpio) return undefined;
  if (limpio.length > 64 || !JOIN_CODE.test(limpio)) {
    return t("Enter only the words that follow “join”, for example cloud-forgotten.");
  }
  return undefined;
}

/** Lo que cada teléfono de prueba le manda al sandbox para unirse: «join cloud-forgotten». */
export function mensajeDeUnion(joinCode: string | null | undefined): string {
  const codigo = (joinCode ?? "").trim();
  return codigo ? `join ${codigo}` : t("join <your code>");
}

/** «+14155238886» → «+1 415 523 8886» (el número del sandbox, que es de EE. UU.). */
export function numeroLegible(e164: string): string {
  const m = /^\+1(\d{3})(\d{3})(\d{4})$/.exec(e164);
  return m ? `+1 ${m[1]} ${m[2]} ${m[3]}` : e164;
}

/** Por qué un número de la cuenta no se puede elegir en el paso 2 (`motivo` del discover). */
export function motivoDeSender(s: Pick<SenderTwilio, "motivo" | "status">): string {
  if (s.motivo === "no_online") return t("Not online in Twilio ({status}).", { status: s.status || t("no status") });
  if (s.motivo === "ya_conectado_aqui") return t("Already connected to this business.");
  return "";
}

/** Nombre del número en la lista del paso 2: «+57 300… · Nombre visible». */
export function etiquetaDeSender(s: Pick<SenderTwilio, "e164" | "display_name">): string {
  const nombre = s.display_name.trim();
  return nombre ? `${s.e164} · ${nombre}` : s.e164;
}

/** La dirección a la que el número ya mandaba sus mensajes, si la API la adjunta (`details.previous_webhook`). */
export function webhookPrevio(details: Record<string, unknown> | undefined): string | null {
  const previo = details?.previous_webhook;
  if (typeof previo === "string") return previo || null;
  if (previo && typeof previo === "object") {
    const url = Object.values(previo as Record<string, unknown>).find((v) => typeof v === "string" && v);
    return typeof url === "string" ? url : null;
  }
  return null;
}

/** Total de una moneda: Twilio informa el precio en negativo (lo que se debita); se muestra como costo. */
export function totalDeMoneda(m: Pick<CostosTwilio["por_moneda"][number], "moneda" | "total">): string {
  const valor = Math.abs(Number(m.total));
  if (!Number.isFinite(valor)) return `${m.total} ${m.moneda}`.trim();
  try {
    return new Intl.NumberFormat(localeTag(), {
      style: "currency",
      currency: m.moneda || "USD",
      maximumFractionDigits: 4,
    }).format(valor);
  } catch {
    // Una moneda que Intl no conoce sale con su código.
    return `${valor} ${m.moneda}`.trim();
  }
}

/**
 * Aviso al terminar de desconectar (`webhooks_restaurados` de la respuesta). Sin restaurar puede ser porque no se
 * pidió o porque el número ya mandaba sus mensajes a otra integración (el backend no la pisa).
 */
export function avisoDesconectado(
  webhooksRestaurados: boolean,
  seRestauraba: boolean,
  requiereLimpiarConsola = false,
): string {
  if (requiereLimpiarConsola) {
    return t("Sandbox disconnected. Delete the two addresses from Sandbox settings in the Twilio console: while they're there, Twilio gets an error with no effect.");
  }
  if (webhooksRestaurados) return t("Number disconnected. Its webhooks went back to their previous address.");
  if (seRestauraba) return t("Number disconnected. Its webhooks already pointed to another address and weren't touched.");
  return t("Number disconnected. Its webhooks stayed as they were in Twilio.");
}

const BASE_BACKEND = "/admin/connections/twilio";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const POST_DE_CONEXION = new Set(["refresh", "webhooks", "test-message", "disconnect"]);

/**
 * Rutas del BFF (`/api/connections/twilio/**`) → ruta del backend (`/admin/connections/twilio/**`). Lista cerrada:
 * solo se reenvía lo que usa el alta y la ficha (P-1, más desconectar, el Sandbox de HU-CONN-20 y las plantillas de
 * P-2), con su método y un id con forma de UUID. Los días de Costos se acotan a 1–90 como el backend.
 */
export function rutaTwilioDeBackend(metodo: string, segmentos: readonly string[], dias?: string | null): string | null {
  const m = metodo.toUpperCase();
  if (segmentos.length === 0) return m === "POST" ? BASE_BACKEND : null;
  const [primero, segundo] = segmentos;
  if (segmentos.length === 1) {
    if (m === "POST" && primero === "discover") return `${BASE_BACKEND}/discover`;
    if (m === "GET" && primero === "capabilities") return `${BASE_BACKEND}/capabilities`;
    if (m === "POST" && primero === "sandbox") return `${BASE_BACKEND}/sandbox`;
    if (m === "GET" && UUID.test(primero)) return `${BASE_BACKEND}/${primero}`;
    return null;
  }
  if (!UUID.test(primero)) return null;
  if (segundo === "templates") return rutaDePlantillas(m, `${BASE_BACKEND}/${primero}/templates`, segmentos.slice(2));
  if (segmentos.length === 3) {
    const sid = segmentos[2];
    // Resultado de la última prueba: `GET {id}/test-message/{SM…}`.
    if (m === "GET" && segundo === "test-message" && SID_DE_MENSAJE.test(sid)) {
      return `${BASE_BACKEND}/${primero}/test-message/${sid}`;
    }
    return null;
  }
  if (segmentos.length !== 2) return null;
  if (m === "POST" && POST_DE_CONEXION.has(segundo)) return `${BASE_BACKEND}/${primero}/${segundo}`;
  if (m === "PUT" && segundo === "credentials") return `${BASE_BACKEND}/${primero}/credentials`;
  if (m === "PATCH" && segundo === "sandbox") return `${BASE_BACKEND}/${primero}/sandbox`;
  if (m === "GET" && segundo === "costs") {
    const n = Number(dias ?? 30);
    const acotado = Number.isInteger(n) ? Math.min(90, Math.max(1, n)) : 30;
    return `${BASE_BACKEND}/${primero}/costs?dias=${acotado}`;
  }
  return null;
}

/**
 * Lo que se ve tras mandar la prueba. Twilio acepta el envío y el rechazo (63015 del Sandbox, 63016 fuera de la
 * ventana…) llega después: la ficha consulta el resultado unos segundos. `final` corta la consulta; si se acaba el
 * tiempo (`vencido`) sin saber si llegó, se dice así, nunca «entregado».
 */
export function resultadoDePrueba(
  r: Pick<ResultadoPruebaTwilio, "estado" | "motivo"> | null,
  vencido: boolean,
): { label: string; tono: Tono; detalle: string; final: boolean } {
  switch (r?.estado) {
    case "read":
      return { label: t("Read"), tono: "success", detalle: t("The message arrived and was opened on that WhatsApp."), final: true };
    case "failed":
      return { label: t("Didn't arrive"), tono: "danger", detalle: r.motivo || t("WhatsApp didn't deliver the message."), final: true };
    case "delivered":
      return { label: t("Delivered"), tono: "success", detalle: t("The message arrived on that number's WhatsApp."), final: vencido };
  }
  if (vencido) {
    return {
      label: t("Unconfirmed"),
      tono: "warning",
      detalle: t("Twilio hasn't confirmed delivery yet. If it doesn't arrive within a minute, check the number and test again."),
      final: true,
    };
  }
  if (r?.estado === "sent") {
    return { label: t("Sent"), tono: "info", detalle: t("WhatsApp received it; waiting for it to reach the phone…"), final: false };
  }
  return { label: t("Sending"), tono: "info", detalle: t("Twilio accepted the test; waiting for WhatsApp…"), final: false };
}

/** Plantillas de una conexión: listar y crear, sincronizar, y enviar, refrescar o borrar una (con id UUID). */
function rutaDePlantillas(metodo: string, base: string, resto: readonly string[]): string | null {
  const [primero, segundo] = resto;
  if (resto.length === 0) return metodo === "GET" || metodo === "POST" ? base : null;
  if (resto.length === 1) {
    if (primero === "sync") return metodo === "POST" ? `${base}/sync` : null;
    return metodo === "DELETE" && UUID.test(primero) ? `${base}/${primero}` : null;
  }
  if (resto.length === 2 && metodo === "POST" && UUID.test(primero) && (segundo === "submit" || segundo === "refresh")) {
    return `${base}/${primero}/${segundo}`;
  }
  return null;
}

// --------------------------------------------------------------------------- plantillas (HU-CONN-14, P-2)

/** Categorías de WhatsApp que acepta el backend (`TwilioPlantillaIn.categoria`). */
export const CATEGORIAS_PLANTILLA_TWILIO = ["UTILITY", "MARKETING", "AUTHENTICATION"] as const;

const NOMBRE_PLANTILLA = /^[a-z0-9_]{1,64}$/;
const IDIOMA_PLANTILLA = /^[a-z]{2}(_[A-Z]{2})?$/;
// La misma expresión que `_PLACEHOLDER` del paquete de Twilio: admite espacios dentro de las llaves.
const VARIABLE = /\{\{\s*(\d+)\s*\}\}/g;
export const MAX_CUERPO_PLANTILLA = 1024;
export const MAX_EJEMPLO_PLANTILLA = 256;

/** Números de las variables `{{n}}` del texto, ordenados y sin repetir. */
export function variablesDeCuerpo(cuerpo: string): number[] {
  const vistos = new Set<number>();
  for (const m of cuerpo.matchAll(VARIABLE)) vistos.add(Number(m[1]));
  return [...vistos].sort((a, b) => a - b);
}

export type ErroresDePlantilla = Partial<Record<"nombre" | "idioma" | "categoria" | "cuerpo" | "ejemplos", string>>;

/**
 * Las reglas del backend (`plantillas.validar` y `validate_variables`) antes de llamar a Twilio: nombre en minúsculas,
 * números y guion bajo; idioma `es` o `es_CO`; las variables de `{{1}}` en adelante sin saltos y cada una con su
 * ejemplo (WhatsApp la rechaza si no); ningún ejemplo de una variable que el texto no usa.
 */
export function erroresDePlantilla(p: PlantillaTwilioIn): ErroresDePlantilla {
  const errores: ErroresDePlantilla = {};
  if (!NOMBRE_PLANTILLA.test(p.nombre.trim())) {
    errores.nombre = t("Use lowercase letters, numbers and underscores (up to 64), for example appointment_reminder.");
  }
  if (!IDIOMA_PLANTILLA.test(p.idioma.trim())) errores.idioma = t("Choose a language.");
  if (!(CATEGORIAS_PLANTILLA_TWILIO as readonly string[]).includes(p.categoria)) errores.categoria = t("Choose a category.");
  if (!p.cuerpo.trim()) errores.cuerpo = t("Write the message.");
  else if (p.cuerpo.length > MAX_CUERPO_PLANTILLA) errores.cuerpo = t("The message can't be longer than {MAX_CUERPO_PLANTILLA} characters.", { MAX_CUERPO_PLANTILLA });
  const usadas = variablesDeCuerpo(p.cuerpo);
  const consecutivas = usadas.every((n, i) => n === i + 1);
  if (!consecutivas) {
    errores.cuerpo ??= t("Variables go from {primera} to {ultima} with no gaps (found {usadas}).", { primera: "{{1}}", ultima: `{{${usadas.length}}}`, usadas: usadas.map((n) => `{{${n}}}`).join(", ") });
    return errores;
  }
  const ejemplos = p.ejemplos ?? {};
  const faltan = usadas.filter((n) => !(ejemplos[String(n)] ?? "").trim());
  const largos = usadas.filter((n) => (ejemplos[String(n)] ?? "").length > MAX_EJEMPLO_PLANTILLA);
  const sobran = Object.keys(ejemplos).filter((k) => !usadas.includes(Number(k)) || !/^\d+$/.test(k));
  if (faltan.length > 0) errores.ejemplos = t("Write an example for {faltan}: WhatsApp requires it to approve the template.", { faltan: faltan.map((n) => `{{${n}}}`).join(", ") });
  else if (largos.length > 0) errores.ejemplos = t("Each example can have up to {MAX_EJEMPLO_PLANTILLA} characters.", { MAX_EJEMPLO_PLANTILLA });
  else if (sobran.length > 0) errores.ejemplos = t("There are examples for variables the message no longer uses.");
  return errores;
}

/** El cuerpo de `POST …/templates`: solo los ejemplos de las variables que usa el texto, sin espacios sobrantes. */
export function cuerpoDePlantilla(p: PlantillaTwilioIn): PlantillaTwilioIn {
  const usadas = variablesDeCuerpo(p.cuerpo);
  const ejemplos = Object.fromEntries(usadas.map((n) => [String(n), (p.ejemplos?.[String(n)] ?? "").trim()]));
  return { nombre: p.nombre.trim(), idioma: p.idioma.trim(), categoria: p.categoria, cuerpo: p.cuerpo, ejemplos };
}

const ESTADOS_PLANTILLA: Record<string, { label: string; tono: Tono }> = localized(() => ({
  creating: { label: t("Being created"), tono: "info" },
  unsubmitted: { label: t("Not sent"), tono: "neutral" },
  received: { label: t("In review"), tono: "warning" },
  pending: { label: t("In review"), tono: "warning" },
  approved: { label: t("Approved||aprobada"), tono: "success" },
  rejected: { label: t("Rejected"), tono: "danger" },
  paused: { label: t("Paused"), tono: "warning" },
  disabled: { label: t("Disabled"), tono: "danger" },
}));

/** Estado de la aprobación de WhatsApp en palabras (Twilio lo da en minúsculas). */
export function estadoPlantillaTwilio(estado: string): { label: string; tono: Tono } {
  return ESTADOS_PLANTILLA[estado] ?? { label: estado || t("No status"), tono: "neutral" };
}

/**
 * Qué se puede hacer con una plantilla. En el Sandbox (HU-CONN-20) solo sirven las preaprobadas de Twilio: no se
 * envían ni se borran (el backend responde 409 `no_aplica_sandbox`). Sin `content_sid` todavía no existe en Twilio:
 * se repite la creación con el mismo nombre.
 */
export function accionesDePlantilla(
  p: Pick<PlantillaTwilio, "estado" | "content_sid">,
  sandbox: boolean,
): { enviar: boolean; refrescar: boolean; borrar: boolean } {
  return {
    enviar: !sandbox && Boolean(p.content_sid) && p.estado === "unsubmitted",
    refrescar: Boolean(p.content_sid),
    borrar: !sandbox,
  };
}
