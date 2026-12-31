/**
 * Publicar una versión de una plantilla con opciones como plantilla de Meta (SPEC-40, ADR-0172 §2,
 * HU-OPC-04 y HU-OPC-06): lógica pura del diálogo y del estado. Los textos están aquí (y no en los
 * componentes) para que una sola fuente diga qué significa cada estado y cada resultado en lenguaje del
 * dueño; los componentes solo los pintan.
 *
 * El backend sigue siendo quien decide: los topes (25 caracteres por botón, 10 botones) se muestran para
 * que el dueño los vea, pero la validación real corre en `POST …/publicar-en-meta` antes de llamar a Meta.
 */
import type { HealthConnectionMeta, OpcionesMetaEstado, OpcionesMetaResultado } from "@/lib/api/types";
import type { ErrorDeApi } from "@/lib/plantillas-opciones";
import { localized, localizedList, t as i18nT } from "@/lib/i18n";

export const MAX_BOTON_META = 25;
export const MAX_BOTONES_META = 10;
export const MAX_EJEMPLO_META = 60;

export type Tono = "success" | "warning" | "danger" | "info" | "neutral";

// ------------------------------------------------------------------ categoría e idioma
export type CategoriaMeta = "UTILITY" | "MARKETING";

export const CATEGORIAS_META: readonly { valor: CategoriaMeta; etiqueta: string; ayuda: string }[] = localizedList(() => [
  {
    valor: "UTILITY",
    etiqueta: i18nT("Utility"),
    ayuda:
      i18nT("For notices about something the customer already requested or did: confirming an appointment, an order or a payment. It usually costs less and is approved more easily."),
  },
  {
    valor: "MARKETING",
    etiqueta: "Marketing",
    ayuda:
      i18nT("For promotions, offers or invitations. It costs more and requires the customer to have agreed to receive promotional messages (consent)."),
  },
]);

/** Meta decide la categoría final: lo que elige el dueño es una petición, y el cobro cambia con ella. */
export const AVISO_CATEGORIA =
  () => i18nT("Meta reviews the message and may reject it or change its category later; the charge changes with the final category.");

export const IDIOMAS_META: readonly { valor: string; etiqueta: string }[] = localizedList(() => [
  { valor: "es", etiqueta: i18nT("Spanish") },
  { valor: "es_CO", etiqueta: i18nT("Spanish (Colombia)") },
  { valor: "es_MX", etiqueta: i18nT("Spanish (Mexico)") },
  { valor: "es_AR", etiqueta: i18nT("Spanish (Argentina)") },
  { valor: "en", etiqueta: i18nT("English") },
  { valor: "pt_BR", etiqueta: i18nT("Portuguese (Brazil)") },
]);

export const IDIOMA_POR_DEFECTO = "es";

export function categoriaEtiqueta(categoria: string | null | undefined): string {
  if (!categoria) return i18nT("No category");
  return CATEGORIAS_META.find((c) => c.valor === categoria)?.etiqueta ?? categoria;
}

export const esCategoriaMeta = (v: string): v is CategoriaMeta => v === "UTILITY" || v === "MARKETING";

// ------------------------------------------------------------------ conexiones
/**
 * Una conexión sirve para publicar si es de WhatsApp y está viva (`connected` o `degraded`: una degradada sigue
 * sirviendo) con el token vigente. `error`, `revoked`, `draft` y `pending` no pueden crear plantillas.
 */
export function motivoNoLista(c: HealthConnectionMeta, ahora: Date = new Date()): string | null {
  if (c.channel !== "whatsapp") return i18nT("It isn't a WhatsApp connection.");
  if (c.status === "revoked") return i18nT("It's paused.");
  if (c.status === "error") return i18nT("It has an error: check its health.");
  if (c.status !== "connected" && c.status !== "degraded") return i18nT("It hasn't finished connecting yet.");
  if (c.token_expires_at && new Date(c.token_expires_at).getTime() <= ahora.getTime()) return i18nT("Its token expired: reconnect it.");
  return null;
}

export function conexionesParaPublicar(conexiones: readonly HealthConnectionMeta[], ahora: Date = new Date()) {
  const listas: HealthConnectionMeta[] = [];
  const noListas: { conexion: HealthConnectionMeta; motivo: string }[] = [];
  for (const c of conexiones) {
    if (c.channel !== "whatsapp") continue;
    const motivo = motivoNoLista(c, ahora);
    if (motivo) noListas.push({ conexion: c, motivo });
    else listas.push(c);
  }
  return { listas, noListas };
}

/** Nombre corto de una conexión para el selector: lo que la distingue sin enseñar ids. */
export function nombreDeConexion(c: Pick<HealthConnectionMeta, "id" | "environment" | "origin">): string {
  const origen = c.origin === "embedded_signup" ? i18nT("Connected with Facebook") : c.origin === "byok" ? i18nT("Own app") : "WhatsApp";
  const entorno = c.environment === "production" ? i18nT("Production") : i18nT("Test");
  return `${origen} · ${entorno} · …${c.id.slice(-6)}`;
}

/** Enlace a las plantillas de Meta de la conexión; con varias (o ninguna elegida) lleva al selector. */
export function enlacePlantillasMeta(conexiones: readonly Pick<HealthConnectionMeta, "id" | "channel">[], elegida?: string | null): string {
  const whatsapp = conexiones.filter((c) => c.channel === "whatsapp");
  if (elegida && whatsapp.some((c) => c.id === elegida)) return `/connections/meta/${elegida}/templates`;
  return whatsapp.length === 1 ? `/connections/meta/${whatsapp[0].id}/templates` : "/templates";
}

// ------------------------------------------------------------------ estado de la plantilla en Meta
export type Presentacion = { etiqueta: string; tono: Tono; explicacion: string };

const ESTADOS_META: Record<string, Presentacion> = localized(() => ({
  DRAFT: {
    etiqueta: i18nT("Sending to Meta"),
    tono: "info",
    explicacion: i18nT("We reserved the template in your WhatsApp account, but Meta hasn't responded yet."),
  },
  PENDING: {
    etiqueta: i18nT("In review"),
    tono: "warning",
    explicacion: i18nT("Meta is reviewing it. It usually takes from a few minutes to a day; it will show here as approved or rejected."),
  },
  APPROVED: {
    etiqueta: i18nT("Approved||aprobada"),
    tono: "success",
    explicacion: i18nT("Meta approved it: outside the 24 hours the message goes out with its buttons and the customer can tap them."),
  },
  REJECTED: {
    etiqueta: i18nT("Rejected"),
    tono: "danger",
    explicacion: i18nT("Meta didn't accept it. A rejected template can't be edited: fix the message and publish a new version."),
  },
  PAUSED: {
    etiqueta: i18nT("Paused"),
    tono: "warning",
    explicacion: i18nT("Meta paused it, usually for poor quality (customers report it or don't read it). While it stays paused it can't be used."),
  },
  DISABLED: {
    etiqueta: i18nT("Disabled"),
    tono: "danger",
    explicacion: i18nT("Meta disabled it and it can't be used again. Publish a new version if you want to keep sending it."),
  },
  IN_APPEAL: {
    etiqueta: i18nT("In appeal"),
    tono: "warning",
    explicacion: i18nT("Meta is reviewing an appeal for this template."),
  },
  DELETED: {
    etiqueta: i18nT("Deleted in Meta"),
    tono: "danger",
    explicacion: i18nT("The template was deleted in Meta. Publish a new version to send it again."),
  },
  PENDING_DELETION: {
    etiqueta: i18nT("Deleted in Meta"),
    tono: "danger",
    explicacion: i18nT("The template is being deleted in Meta. Publish a new version to send it again."),
  },
}));

export function presentacionDeEstado(estado: string | null | undefined): Presentacion {
  const clave = (estado ?? "").toUpperCase();
  return (
    ESTADOS_META[clave] ?? {
      etiqueta: estado ? i18nT("Meta status: {estado}", { estado }) : i18nT("No status"),
      tono: "neutral",
      explicacion: i18nT("Meta returned a status the panel doesn't recognize. Check it in the connection's templates."),
    }
  );
}

// ------------------------------------------------------------------ resultado de una publicación
export type PresentacionResultado = Presentacion & {
  /** Qué hacer ahora, en una frase. */
  siguiente?: string;
};

const RESULTADOS: Record<string, PresentacionResultado> = localized(() => ({
  published: {
    etiqueta: i18nT("Sent to Meta"),
    tono: "success",
    explicacion: i18nT("The template was created in your WhatsApp account and Meta is reviewing it."),
    siguiente: i18nT("Once approved, the message will go out with buttons outside the 24 hours. Meanwhile it goes out as text."),
  },
  already_published: {
    etiqueta: i18nT("Already in Meta"),
    tono: "info",
    explicacion: i18nT("This version had already been sent to Meta: no other template was created and no other slot was used."),
  },
  network_error: {
    etiqueta: i18nT("Unconfirmed"),
    tono: "warning",
    explicacion: i18nT("The connection to Meta dropped and we don't know if the template was created."),
    siguiente: i18nT("You can retry: before creating anything we check whether Meta already has it, so it isn't duplicated."),
  },
  rate_limited: {
    etiqueta: i18nT("Creation limit"),
    tono: "warning",
    explicacion: i18nT("Meta limits how many templates can be created per hour in a WhatsApp account."),
    siguiente: i18nT("Wait a while and retry."),
  },
  in_progress: {
    etiqueta: i18nT("Already being sent"),
    tono: "info",
    explicacion: i18nT("Another attempt to publish this same version is still in progress."),
    siguiente: i18nT("Wait a few seconds, check the status and retry only if it doesn't progress."),
  },
  internal_error: {
    etiqueta: i18nT("Failed on our side"),
    tono: "warning",
    explicacion: i18nT("Something failed while processing the publication. The version is still published as an interactive message."),
    siguiente: i18nT("Retry in a few minutes: the template won't be duplicated."),
  },
  meta_rejected: {
    etiqueta: i18nT("Meta didn't accept it"),
    tono: "danger",
    explicacion: i18nT("Meta returned an error while creating the template and nothing was created."),
    siguiente: i18nT("Check the reason, fix the message and publish a new version."),
  },
  invalid_definition: {
    etiqueta: i18nT("Doesn't meet Meta's rules"),
    tono: "danger",
    explicacion: i18nT("The message doesn't meet the limits of a Meta template. Nothing was sent to Meta."),
    siguiente: i18nT("Fix the draft and publish a new version."),
  },
  name_taken: {
    etiqueta: i18nT("Name already used"),
    tono: "danger",
    explicacion: i18nT("Your WhatsApp account already has another template with this version's name."),
    siguiente: i18nT("Publish a new version: it will have a different name."),
  },
  other_account: {
    etiqueta: i18nT("Belongs to another account"),
    tono: "danger",
    explicacion: i18nT("This version is already linked to a template from another WhatsApp account."),
    siguiente: i18nT("Publish a new version to use this connection."),
  },
  template_deleted: {
    etiqueta: i18nT("Deleted in Meta"),
    tono: "danger",
    explicacion: i18nT("The template this version had was deleted in Meta."),
    siguiente: i18nT("Publish a new version to send it again."),
  },
  meta_id_taken: {
    etiqueta: i18nT("Duplicate template"),
    tono: "danger",
    explicacion: i18nT("Meta returned a template that's already registered in another version of your business."),
    siguiente: i18nT("Don't repeat it: write to the SolversHub team so they can check it."),
  },
  connection_not_ready: {
    etiqueta: i18nT("Connection not ready"),
    tono: "danger",
    explicacion: i18nT("The chosen WhatsApp connection isn't ready to create templates (account or access)."),
    siguiente: i18nT("Check its health in Connections, or choose another one, and publish again."),
  },
  template_quota_full: {
    etiqueta: i18nT("Account full"),
    tono: "danger",
    explicacion: i18nT("Your WhatsApp account already has the maximum number of templates Meta allows. Meta wasn't called."),
    siguiente: i18nT("Delete templates you don't use and publish this version again."),
  },
  version_retired: {
    etiqueta: i18nT("Version retired"),
    tono: "danger",
    explicacion: i18nT("This version is retired and is no longer sent."),
    siguiente: i18nT("Publish a new version."),
  },
  version_not_found: {
    etiqueta: i18nT("Not found"),
    tono: "danger",
    explicacion: i18nT("We couldn't find that template version."),
    siguiente: i18nT("Reload the page."),
  },
  invalid_category: {
    etiqueta: i18nT("Invalid category"),
    tono: "danger",
    explicacion: i18nT("The category must be Utility or Marketing."),
  },
  invalid_language: {
    etiqueta: i18nT("Invalid language"),
    tono: "danger",
    explicacion: i18nT("The chosen language isn't valid. Use one from the list."),
  },
}));

export function presentacionDeResultado(outcome: string): PresentacionResultado {
  return (
    RESULTADOS[outcome] ?? {
      etiqueta: i18nT("Couldn't publish"),
      tono: "warning",
      explicacion: i18nT("Publishing to Meta didn't finish. The version is still published as an interactive message."),
    }
  );
}

export const FALLO_NO_ROMPE_LA_VERSION = () => i18nT("The version is still published as an interactive message: customers who wrote in the last 24 hours see it.");

// ------------------------------------------------------------------ estado de una versión (lo persistido + lo último intentado)
export type EstadoDeVersion = {
  /** Hay plantilla de Meta ligada a la versión. */
  enMeta: boolean;
  aprobada: boolean;
  insignia: { etiqueta: string; tono: Tono };
  explicacion: string;
  siguiente?: string;
  /** Motivo de rechazo, recomendación de Meta o error del último intento. */
  motivo?: string;
  recomendacion?: string;
  /** Solo si repetir la misma petición puede resolverlo (nunca se reenvía sola). */
  reintentable: boolean;
  categoriaCambiada: { de: string; a: string } | null;
};

/**
 * Qué decir de una versión. `meta` es lo persistido (lo escriben los webhooks de estado y de categoría de
 * Meta); `ultimo` es la respuesta del último intento hecho en esta pantalla, que sí trae `outcome` y
 * `reintentable` (la API no los guarda). `ultimo` solo manda mientras la plantilla siga sin respuesta de
 * Meta: una vez que hay estado real (PENDING, APPROVED…), ese manda.
 */
export function estadoDeVersion(meta: OpcionesMetaEstado | null | undefined, ultimo?: OpcionesMetaResultado | null): EstadoDeVersion {
  const sinRespuestaDeMeta = !meta || meta.estado === "DRAFT";
  if (ultimo && !ultimo.ok && sinRespuestaDeMeta) {
    const r = presentacionDeResultado(ultimo.outcome);
    return {
      enMeta: !!meta,
      aprobada: false,
      insignia: { etiqueta: r.etiqueta, tono: r.tono },
      explicacion: r.explicacion,
      siguiente: r.siguiente,
      motivo: ultimo.motivo ?? undefined,
      reintentable: ultimo.reintentable,
      categoriaCambiada: null,
    };
  }
  if (!meta) {
    return {
      enMeta: false,
      aprobada: false,
      insignia: { etiqueta: i18nT("Not sent to Meta"), tono: "neutral" },
      explicacion: i18nT("This version only exists as an interactive message. Publish it to Meta so it also goes out outside the 24 hours."),
      reintentable: false,
      categoriaCambiada: null,
    };
  }
  const base = presentacionDeEstado(meta.estado);
  const cambio =
    meta.categoria_anterior && meta.categoria && meta.categoria_anterior !== meta.categoria
      ? { de: meta.categoria_anterior, a: meta.categoria }
      : null;
  if (meta.estado === "DRAFT") {
    const error = meta.error_de_publicacion?.trim();
    if (!error) {
      return {
        enMeta: true,
        aprobada: false,
        insignia: { etiqueta: base.etiqueta, tono: base.tono },
        explicacion: base.explicacion,
        siguiente: i18nT("If it doesn't change in a few minutes, open this page again."),
        reintentable: false,
        categoriaCambiada: cambio,
      };
    }
    // `error_de_publicacion` guarda el motivo o, si no hubo, el código del resultado.
    const conocido = RESULTADOS[error];
    return {
      enMeta: true,
      aprobada: false,
      insignia: { etiqueta: conocido?.etiqueta ?? i18nT("Couldn't send"), tono: conocido?.tono ?? "warning" },
      explicacion: conocido?.explicacion ?? i18nT("The last attempt to send it to Meta didn't finish."),
      siguiente: conocido?.siguiente ?? i18nT("You can retry: we first check whether Meta already has it, so it isn't duplicated."),
      motivo: conocido ? undefined : error,
      reintentable: conocido ? REINTENTABLES.has(error) : true,
      categoriaCambiada: cambio,
    };
  }
  const rechazada = meta.estado === "REJECTED";
  return {
    enMeta: true,
    aprobada: meta.estado === "APPROVED",
    insignia: { etiqueta: base.etiqueta, tono: base.tono },
    explicacion: base.explicacion,
    motivo: rechazada ? (meta.motivo_rechazo ?? undefined) : undefined,
    recomendacion: rechazada ? (meta.recomendacion ?? undefined) : undefined,
    reintentable: false,
    categoriaCambiada: cambio,
  };
}

/** Los mismos que el backend marca como reintentables (`core/kernel/opciones/meta.py::REINTENTABLES`). */
export const REINTENTABLES: ReadonlySet<string> = new Set(["network_error", "rate_limited", "in_progress", "internal_error"]);

// ------------------------------------------------------------------ degradación
/**
 * Sin plantilla de Meta aprobada, dentro de las 24 horas todo sigue igual (interactivo) y fuera de ellas el
 * mensaje sale como texto con las opciones numeradas, sin ejecución directa.
 */
export function avisoDeDegradacion(estado: EstadoDeVersion): { titulo: string; texto: string } | null {
  if (estado.aprobada) return null;
  const texto =
    i18nT("Within 24 hours of the customer's last message, the message goes out with buttons and tapping an option runs the action. After that window it goes out as text with numbered options and tapping them does nothing.");
  return {
    titulo: estado.enMeta
      ? i18nT("Until Meta approves it, outside the 24 hours it goes out as text")
      : i18nT("Without a Meta template, outside the 24 hours it goes out as text"),
    texto,
  };
}

// ------------------------------------------------------------------ vista previa de los componentes de Meta
type ComponenteMeta = { type?: string; text?: string; buttons?: { type?: string; text?: string }[] };

export type ResumenDeComponentes = {
  cuerpo: string;
  pie: string | null;
  botones: { texto: string; largo: number; excede: boolean }[];
  /** Hay más botones que el tope de Meta. */
  excedeBotones: boolean;
};

export function resumirComponentes(componentes: readonly unknown[] | null | undefined): ResumenDeComponentes {
  const lista = (componentes ?? []).filter((c): c is ComponenteMeta => !!c && typeof c === "object");
  const tipo = (t: string) => lista.find((c) => (c.type ?? "").toUpperCase() === t);
  const botones = (tipo("BUTTONS")?.buttons ?? [])
    .filter((b) => (b.type ?? "").toUpperCase() === "QUICK_REPLY")
    .map((b) => {
      const texto = b.text ?? "";
      const largo = [...texto].length;
      return { texto, largo, excede: largo > MAX_BOTON_META };
    });
  return {
    cuerpo: tipo("BODY")?.text ?? "",
    pie: tipo("FOOTER")?.text ?? null,
    botones,
    excedeBotones: botones.length > MAX_BOTONES_META,
  };
}

// ------------------------------------------------------------------ valores de muestra de las variables
/** Meta exige un ejemplo por variable y lo revisa: nunca datos de un cliente real. */
export const EJEMPLOS_SUGERIDOS: Record<string, string> = localized(() => ({
  "cliente.nombre": "Ana",
  "cliente.telefono": "3001234567",
  "negocio.nombre": i18nT("My business"),
}));

export function ejemplosIniciales(variables: readonly string[]): Record<string, string> {
  return Object.fromEntries(variables.map((v) => [v, EJEMPLOS_SUGERIDOS[v] ?? i18nT("Example")]));
}

/** Solo viaja lo escrito, recortado al tope; una variable sin valor la completa el backend. */
export function ejemplosParaEnviar(ejemplos: Record<string, string>): Record<string, string> {
  const salida: Record<string, string> = {};
  for (const [ruta, valor] of Object.entries(ejemplos)) {
    const v = [...valor.trim()].slice(0, MAX_EJEMPLO_META).join("");
    if (v) salida[ruta] = v;
  }
  return salida;
}

// ------------------------------------------------------------------ la petición
export type PedidoMeta = {
  connection_id: string;
  categoria: CategoriaMeta;
  idioma: string;
  ejemplos: Record<string, string>;
};

/** Por qué no se puede enviar todavía (o null). La confirmación explícita es parte de la validación. */
export function motivoNoEnviar(p: { conexion: string | null; categoria: string | null; entendido: boolean }): string | null {
  if (!p.conexion) return i18nT("Choose the WhatsApp connection.");
  if (!p.categoria || !esCategoriaMeta(p.categoria)) return i18nT("Choose the category.");
  if (!p.entendido) return i18nT("Confirm that you understand what will happen.");
  return null;
}

/** Nombre que tendrá la plantilla en Meta: `<clave>_v<n>`. */
export const nombreEnMeta = (clave: string, version: number): string => `${clave}_v${version}`;

// ------------------------------------------------------------------ errores de la API
/**
 * Texto de un fallo de la petición (no del resultado: ese llega con 200 y `ok: false`). Contempla el sobre
 * propio `{error: {code, message, details}}` y el 422 estándar de FastAPI (`detail`), que el BFF traduce a
 * «Revisa: categoria».
 */
export function mensajeDePublicacion(e: Pick<ErrorDeApi, "status" | "code" | "mensaje" | "campos">): string {
  const campos = e.campos ?? [];
  if (e.status === 403) return i18nT("Only the business owner can publish to Meta.");
  if (e.status === 404) return i18nT("That template or version no longer exists. Reload the page.");
  if (e.status === 409) return e.code === "version_retirada" ? i18nT("That version is retired. Publish a new version.") : e.mensaje;
  if (e.status === 422) {
    if (e.code === "categoria_invalida" || campos.includes("categoria") || /categoria/i.test(e.mensaje)) {
      return i18nT("Choose a valid category: Utility or Marketing.");
    }
    if (e.code === "idioma_invalido" || campos.includes("idioma")) return i18nT("Choose a language from the list.");
    if (e.code === "conexion_invalida" || campos.includes("connection_id")) return i18nT("Choose a WhatsApp connection from the list.");
    return e.mensaje;
  }
  if (e.status === 0 || e.status >= 500) {
    return i18nT("Couldn't complete the request. You can retry: the template won't be duplicated in Meta.");
  }
  return e.mensaje;
}

/** Un fallo de red o del servidor puede haber llegado a Meta: reintentar es seguro (el backend concilia). */
export const esFalloReintentable = (e: Pick<ErrorDeApi, "status">): boolean => e.status === 0 || e.status >= 500;
