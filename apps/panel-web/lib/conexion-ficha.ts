import { formatearIdentificador } from "@/lib/conversaciones/nombre";
import type { ConexionConsola } from "@/lib/conexiones";
import { localized, t } from "@/lib/i18n";

/**
 * Ficha de conexión por tipo (HU-UX-09, D-37): reglas puras. Sin JSX ni fetch.
 *
 * Decisiones del dueño (2026-11-06): una ficha por número (`/conexiones/[id]` con el id de la
 * conexión de canal, para todos los tipos) y la pestaña Agentes solo en los canales; las
 * integraciones (Google, SMTP) no la tienen porque el backend responde 422.
 */

export type TipoDeFicha =
  | "whatsapp_meta"
  | "whatsapp_waweb"
  | "webchat"
  | "instagram"
  | "messenger"
  | "google_calendar"
  | "smtp"
  /** WhatsApp vía Twilio (ADR-0186): alta guiada, salud, prueba, credenciales y costos propios. */
  | "whatsapp_twilio"
  /** Telegram con bot propio (ADR-0199): alta con el token de @BotFather, salud, prueba y credenciales. */
  | "telegram"
  /** Otros canales manuales (Plivo): credenciales y agentes. */
  | "manual";

export type Pestana =
  | "salud"
  | "resumen"
  | "prueba"
  | "numeros"
  | "plantillas"
  | "webhook"
  | "produccion"
  | "costos"
  | "agentes"
  | "versiones"
  | "vinculacion"
  | "estado"
  | "apariencia"
  | "instalacion"
  | "cuenta"
  | "agenda"
  | "credenciales"
  /** Quién puede escribir a la conexión (HU-PERS-04, ADR-0228): modo, contactos, código y rechazos. */
  | "acceso";

const ETIQUETAS: Record<Pestana, string> = localized(() => ({
  salud: t("Health"),
  resumen: t("Overview and health"),
  prueba: t("Test"),
  numeros: t("Numbers"),
  plantillas: t("Templates"),
  webhook: "Webhook",
  produccion: t("Production"),
  costos: t("Costs"),
  agentes: t("Agents"),
  versiones: t("Versions"),
  vinculacion: t("Linking"),
  estado: t("Status"),
  apariencia: t("Appearance"),
  instalacion: t("Installation"),
  cuenta: t("Account"),
  agenda: t("Scheduling"),
  credenciales: t("Credentials"),
  acceso: t("Access"),
}));

/** Segmento de la URL de cada pestaña (rutas en inglés). La clave interna no cambia. */
export const SEGMENTO_DE_PESTANA: Record<Pestana, string> = {
  salud: "health",
  resumen: "summary",
  prueba: "test",
  numeros: "numbers",
  plantillas: "templates",
  webhook: "webhook",
  produccion: "production",
  costos: "costs",
  agentes: "agents",
  versiones: "versions",
  vinculacion: "linking",
  estado: "status",
  apariencia: "appearance",
  instalacion: "installation",
  cuenta: "account",
  agenda: "schedule",
  credenciales: "credentials",
  acceso: "access",
};

/** Pestañas por tipo, en orden. La primera es la que abre `/conexiones/[id]`. */
export const PESTANAS_POR_TIPO: Record<TipoDeFicha, Pestana[]> = {
  whatsapp_meta: ["salud", "agentes", "acceso", "numeros", "plantillas", "costos", "webhook", "produccion", "versiones"],
  whatsapp_waweb: ["estado", "agentes", "acceso", "versiones"],
  webchat: ["apariencia", "instalacion", "agentes", "acceso", "versiones"],
  instagram: ["cuenta", "agentes", "versiones"],
  messenger: ["cuenta", "agentes", "versiones"],
  google_calendar: ["cuenta", "agenda"],
  smtp: ["credenciales"],
  whatsapp_twilio: ["resumen", "agentes", "acceso", "plantillas", "prueba", "credenciales", "costos", "versiones"],
  telegram: ["resumen", "agentes", "acceso", "prueba", "credenciales", "versiones"],
  manual: ["credenciales", "agentes", "versiones"],
};

/** Pestañas que muestran datos de la cuenta de Meta (`meta_connection_id`), no del número. En Twilio, Plantillas es de la conexión. */
export const PESTANAS_DE_CUENTA_META: ReadonlySet<Pestana> = new Set([
  "salud",
  "numeros",
  "plantillas",
  "webhook",
  "produccion",
  "costos",
]);

type ConTipo = Pick<ConexionConsola, "type_id" | "meta_connection_id" | "conversational">;

export function tipoDeFicha(c: ConTipo): TipoDeFicha {
  switch (c.type_id) {
    case "whatsapp_meta":
      return "whatsapp_meta";
    case "whatsapp_waweb":
      return "whatsapp_waweb";
    case "webchat":
      return "webchat";
    case "instagram_meta":
      return "instagram";
    case "messenger_meta":
      return "messenger";
    case "google_calendar":
      return "google_calendar";
    case "email_smtp":
      return "smtp";
    case "whatsapp_twilio":
      return "whatsapp_twilio";
    case "telegram":
      return "telegram";
  }
  // Filas viejas sin `type_id` que salen por una cuenta de Meta: el WhatsApp oficial.
  if (!c.type_id && c.meta_connection_id) return "whatsapp_meta";
  return c.conversational ? "manual" : "smtp";
}

/**
 * Pestañas que van dentro de «Avanzado» en el WhatsApp oficial: así la ficha no pasa de seis
 * (HIG, tab-views). En los demás tipos caben todas.
 */
export const PESTANAS_AVANZADAS: ReadonlySet<Pestana> = new Set(["webhook", "produccion", "versiones"]);

export function pestanasDeFicha(
  id: string,
  tipo: TipoDeFicha,
): { slug: Pestana; href: string; label: string; avanzada: boolean }[] {
  return PESTANAS_POR_TIPO[tipo].map((slug) => ({
    slug,
    href: `/connections/${id}/${SEGMENTO_DE_PESTANA[slug]}`,
    label: ETIQUETAS[slug],
    avanzada: tipo === "whatsapp_meta" && PESTANAS_AVANZADAS.has(slug),
  }));
}

export function tienePestana(tipo: TipoDeFicha, pestana: Pestana): boolean {
  return PESTANAS_POR_TIPO[tipo].includes(pestana);
}

/** Ruta de la ficha (abre su primera pestaña). */
export function rutaDeFicha(c: Pick<ConexionConsola, "id">): string {
  return `/connections/${c.id}`;
}

const TIPO_LEGIBLE: Record<TipoDeFicha, string> = localized(() => ({
  whatsapp_meta: t("Official WhatsApp"),
  whatsapp_waweb: t("WhatsApp with QR"),
  webchat: t("Web chat"),
  instagram: "Instagram",
  messenger: "Messenger",
  google_calendar: "Google Calendar",
  smtp: t("Email"),
  whatsapp_twilio: t("WhatsApp via Twilio"),
  telegram: "Telegram",
  manual: t("Manual channel"),
}));

export function tipoLegible(tipo: TipoDeFicha): string {
  return TIPO_LEGIBLE[tipo];
}

/**
 * Número visible del WhatsApp oficial (lo que sincronizó Meta) o del WhatsApp Web vinculado:
 * un celular colombiano sale como «+57 300 555 0101»; otro país, con su «+». `null` si no se conoce.
 */
export function numeroVisible(c: Pick<ConexionConsola, "display_phone_number">): string | null {
  const numero = c.display_phone_number?.trim();
  if (!numero) return null;
  const solo = digitos(numero);
  const colombiano = formatearIdentificador(solo);
  return colombiano !== solo ? colombiano : numero;
}

/** Número del vínculo `waweb`, que llega sin «+» (solo dígitos). */
function numeroVinculado(c: Pick<ConexionConsola, "display_phone_number">): string | null {
  const numero = numeroVisible(c);
  if (!numero) return null;
  return /^\d/.test(numero) ? `+${numero}` : numero;
}

/** «Tipo legible · detalle» de la cabecera; el detalle es el número, el nombre, la cuenta o el dominio. */
export function subtituloDeFicha(
  c: Pick<ConexionConsola, "external_id" | "display_phone_number" | "display_name">,
  tipo: TipoDeFicha,
): string {
  // En WhatsApp Web el `external_id` es `waweb:<uuid>`: no se muestra; la identidad viene aparte.
  if (tipo === "whatsapp_waweb") {
    const nombre = c.display_name?.trim() || null;
    const numero = numeroVinculado(c);
    const detalle = [nombre, numero].filter(Boolean).join(" · ");
    return detalle ? `${tipoLegible(tipo)} · ${detalle}` : tipoLegible(tipo);
  }
  // En el Sandbox de Twilio (HU-CONN-20) `external_id` es `sandbox:<AccountSid>`: el número es el compartido de Twilio
  // y no identifica a la conexión, así que se dice que es el Sandbox.
  if (tipo === "whatsapp_twilio" && c.external_id?.startsWith("sandbox:")) return `${tipoLegible(tipo)} · Sandbox`;
  // En Telegram `external_id` es el id del bot (de `getMe`): no le dice nada al dueño. El @usuario llega como
  // `display_name` (consola de conexiones, ADR-0199).
  if (tipo === "telegram") {
    const usuario = c.display_name?.trim();
    return usuario ? `${tipoLegible(tipo)} · ${usuario}` : tipoLegible(tipo);
  }
  // En WhatsApp oficial `external_id` es el phone_number_id de Meta: el número es otro campo. En
  // Twilio `external_id` es el número del sender (`sender_e164`).
  const numero =
    tipo === "whatsapp_meta"
      ? numeroVisible(c)
      : tipo === "whatsapp_twilio"
        ? numeroVisible({ display_phone_number: c.external_id })
        : null;
  if (numero) return `${tipoLegible(tipo)} · ${numero}`;
  const crudo = c.external_id?.trim();
  // Un número sin «+» se muestra como teléfono; un id numérico largo de Meta (Instagram) no dice nada al dueño.
  const detalle = !crudo ? crudo : /^\d{12,}$/.test(crudo) ? "" : crudo;
  return detalle ? `${tipoLegible(tipo)} · ${detalle}` : tipoLegible(tipo);
}

/**
 * Un solo estado por conexión, en la lista y en la cabecera: une «activa» con la salud de la
 * cuenta de Meta, para no mostrar dos insignias que hay que interpretar juntas.
 */
export function estadoDeConexion(
  c: Pick<ConexionConsola, "active" | "health" | "meta_connection_id"> &
    Partial<Pick<ConexionConsola, "type_id" | "display_phone_number" | "display_name">>,
): { label: string; tono: "success" | "warning" | "danger" | "neutral" | "info" } {
  if (c.health === "paused" || !c.active) return { label: t("Paused"), tono: "neutral" };
  // Sin cuenta de Meta el backend solo informa activa o pausada (`consola_conexiones.salud`).
  // No se dice «Funciona» de lo que no consta: un WhatsApp por QR sin teléfono vinculado, o un correo que la API no
  // informa si se probó.
  if (c.type_id === "whatsapp_waweb" && !c.display_phone_number && !c.display_name) return { label: t("Not linked"), tono: "warning" };
  if (c.type_id === "email_smtp") return { label: t("Active"), tono: "neutral" };
  if (!muestraSalud(c)) return { label: t("Working"), tono: "success" };
  if (c.health === "pending") return { label: t("Unfinished"), tono: "info" };
  if (c.health === "error") return { label: t("Not working"), tono: "danger" };
  if (c.health === "degraded") return { label: t("With warnings"), tono: "warning" };
  return { label: t("Working"), tono: "success" };
}

/** ¿Necesita atención? Se avisa arriba de la lista con un enlace a su Salud. */
export function necesitaAtencion(c: Pick<ConexionConsola, "active" | "health" | "meta_connection_id">): boolean {
  return muestraSalud(c) && c.active && (c.health === "degraded" || c.health === "error");
}

/** ¿La lista muestra la salud? Solo en las conexiones que salen por una cuenta de Meta. */
export function muestraSalud(c: Pick<ConexionConsola, "meta_connection_id">): boolean {
  return c.meta_connection_id != null;
}

/** Conexiones de la misma cuenta de Meta (para «esta cuenta tiene N números»). */
export function numerosDeLaCuenta(items: ConexionConsola[], metaId: string | null): ConexionConsola[] {
  if (!metaId) return [];
  return items.filter((c) => c.meta_connection_id === metaId && tipoDeFicha(c) === "whatsapp_meta");
}

/**
 * Rutas del hub de Meta (`/connections/meta/[metaId]/**`) → pestaña de la ficha. La parte que sigue a
 * la pestaña se conserva (`numbers/business`). `go-live` es un paso de Producción. Las claves en
 * español son las de los enlaces de antes: llegan por la redirección de `/conexiones/meta/**`.
 */
const SECCIONES_DE_META: Record<string, string> = {
  "": "health",
  health: "health",
  credentials: "webhook/credentials",
  numbers: "numbers",
  templates: "templates",
  production: "production",
  "go-live": "production/go-live",
  webhook: "webhook",
  salud: "health",
  credenciales: "webhook/credentials",
  numeros: "numbers",
  plantillas: "templates",
  produccion: "production",
  "pasar-a-produccion": "production/go-live",
};
const SUBSECCIONES_DE_META: Record<string, string> = { negocio: "business", pasar: "go-live", credenciales: "credentials" };

export function destinoDeRutaMeta(resto: string[]): string {
  const [primera = "", ...demas] = resto;
  const base = SECCIONES_DE_META[primera];
  if (base === undefined) return "health";
  return [base, ...demas.map((s) => SUBSECCIONES_DE_META[s] ?? s)].join("/");
}

/**
 * La conexión de canal que abre una cuenta de Meta: su número principal o el primero. `null` si
 * la cuenta no tiene números (la ruta vieja vuelve a la lista).
 */
export function conexionDeCuentaMeta(items: ConexionConsola[], metaId: string): ConexionConsola | null {
  const numeros = numerosDeLaCuenta(items, metaId);
  const todas = numeros.length > 0 ? numeros : items.filter((c) => c.meta_connection_id === metaId);
  return todas.find((c) => c.is_primary) ?? todas[0] ?? null;
}

/** La única conexión de un tipo, si hay exactamente una (para las rutas globales viejas). */
export function unicaDeTipo(items: ConexionConsola[], tipo: TipoDeFicha): ConexionConsola | null {
  const delTipo = items.filter((c) => tipoDeFicha(c) === tipo);
  return delTipo.length === 1 ? delTipo[0] : null;
}

/** Une ruta y query string (`?alta=1`, `?google=…` sobreviven a la redirección). */
export function conQuery(ruta: string, query: Record<string, string | string[] | undefined>): string {
  const params = new URLSearchParams();
  for (const [clave, valor] of Object.entries(query)) {
    if (valor === undefined) continue;
    for (const v of Array.isArray(valor) ? valor : [valor]) params.append(clave, v);
  }
  const qs = params.toString();
  return qs ? `${ruta}?${qs}` : ruta;
}

/**
 * ¿Puede cambiar los agentes de la conexión? La misma regla de `connection_agents.py`: el master
 * siempre; los demás con `settings` de escritura y viendo `connections`.
 */
export function puedeEditarAgentesDeConexion(me: {
  role?: string | null;
  permissions?: Record<string, string | null | undefined> | null;
}): boolean {
  if (me.role === "master") return true;
  return me.permissions?.settings === "write" && me.permissions?.connections != null;
}

const ROLES: Record<string, string> = localized(() => ({ core: t("Coordinator"), specialist: t("Specialist"), backoffice: "Back-office" }));

export function rolLegible(role: string): string {
  return ROLES[role] ?? role;
}

/** Mensajes de los 409/403 de `connection_agents.py` por `code` estable. */
const ERRORES_AGENTES: Record<string, string> = localized(() => ({
  core_missing: t("This connection doesn't have a Coordinator yet: without it you can't add specialists."),
  core_required: t("The system manages the Coordinator: it can't be disabled or removed."),
  not_specialist: t("Only specialists can be added: the system manages the Coordinator."),
  default_disabled: t("The main agent has to be enabled."),
  default_required: t("The connection needs a main agent: choose another one before changing this one."),
  connection_not_conversational: t("This connection is an integration: it doesn't have agents."),
}));

export function mensajeErrorAgentes(code: string | undefined, fallback: string): string {
  return (code && ERRORES_AGENTES[code]) || fallback;
}

const digitos = (s: string) => s.replace(/\D/g, "");

/** Filas de costo por número que son de la cuenta (se comparan solo los dígitos). */
export function costosDeLaCuenta<T extends { phone_number: string }>(filas: T[], numeros: string[]): T[] {
  const propios = new Set(numeros.map(digitos).filter(Boolean));
  return filas.filter((f) => propios.has(digitos(f.phone_number)));
}

/**
 * Enlace a la salud de Meta que reemplaza a la página global (HU-UX-09): con una sola cuenta, su
 * pestaña Salud (la ruta vieja de la cuenta resuelve el número); con varias o ninguna, la lista,
 * que muestra la salud en cada fila Meta.
 */
export function enlaceSaludMeta(metaIds: string[]): string {
  const unicas = [...new Set(metaIds)];
  return unicas.length === 1 ? `/connections/meta/${encodeURIComponent(unicas[0])}/health` : "/connections";
}

/** Id de `ChannelIcon` para la conexión (el catálogo de íconos no conoce `whatsapp_meta`). */
export function iconoDeConexion(c: Pick<ConexionConsola, "type_id" | "channel">): string {
  if (c.type_id === "telegram") return "telegram";
  return c.type_id === "whatsapp_meta" || c.type_id === "whatsapp_twilio" ? "whatsapp" : (c.type_id ?? c.channel);
}
