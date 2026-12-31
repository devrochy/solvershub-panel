import { puedeEditarDatosCliente } from "@/lib/datos-cliente";
import type { OpcionConfig } from "@/lib/api/types";
import { localized, localizedList, t } from "@/lib/i18n";

/**
 * Secciones de Configuración, agrupadas por tarea (no por formulario): el dueño busca «cuándo
 * atiendo», no «Identidad». Este módulo es la única fuente del menú, de los alias de la URL y de
 * qué grupos del catálogo (SPEC-37) pinta cada sección de la antigua pantalla de Identidad.
 */

export type SeccionId =
  | "identidad"
  | "horario"
  | "datos-cliente"
  | "pagos"
  | "voz"
  | "calidad"
  | "memoria"
  | "chat-web"
  | "multimedia"
  | "whatsapp-web"
  | "cerebro"
  | "agentspec"
  | "accesibilidad";

export type GrupoMenuId = "negocio" | "respuesta" | "canales" | "avanzado";

export type GrupoCatalogo = OpcionConfig["grupo"];

export interface Seccion {
  id: SeccionId;
  grupo: GrupoMenuId;
  titulo: string;
  /** Una línea que explica para qué sirve; se muestra bajo el título de la sección. */
  descripcion: string;
  /** Si la edita el formulario de identidad: qué grupos del catálogo pinta. */
  gruposIdentidad?: GrupoCatalogo[];
}

export const GRUPOS_MENU: { id: GrupoMenuId; titulo: string; nota?: string }[] = localizedList(() => [
  { id: "negocio", titulo: t("My business") },
  { id: "respuesta", titulo: t("How it replies") },
  { id: "canales", titulo: t("Channels & media") },
  {
    id: "avanzado",
    titulo: t("Advanced"),
    nota: t("You usually don't need to touch this: the defaults work for most businesses."),
  },
]);

export const SECCIONES: Seccion[] = localizedList(() => [
  {
    id: "identidad",
    grupo: "negocio",
    titulo: t("Identity"),
    descripcion: t("How the assistant introduces itself and where your business is."),
    gruposIdentidad: ["identidad"],
  },
  {
    id: "horario",
    grupo: "negocio",
    titulo: t("Business hours and escalation"),
    descripcion: t("When the assistant replies and when it hands the conversation to a person."),
    gruposIdentidad: ["horario", "escalamiento"],
  },
  {
    id: "datos-cliente",
    grupo: "negocio",
    titulo: t("Customer details"),
    descripcion: t("How you give notice about data use and how a customer opts out. What each agent asks for is set in its editor."),
  },
  {
    id: "pagos",
    grupo: "negocio",
    titulo: t("Payments"),
    descripcion: t("How your customers pay you: cash on delivery, transfer and online payment. Agents offer what you register here."),
  },
  {
    id: "voz",
    grupo: "respuesta",
    titulo: t("Voice & style"),
    descripcion:
      t("Your brand's voice, the assistant's base personality and the pace of its replies. The voice applies when you publish a new version of the agent."),
    gruposIdentidad: ["voz", "respuesta"],
  },
  {
    id: "calidad",
    grupo: "respuesta",
    titulo: t("Reply quality"),
    descripcion: t("When the assistant thinks harder and which checks it applies before replying."),
    gruposIdentidad: ["calidad"],
  },
  {
    id: "memoria",
    grupo: "respuesta",
    titulo: t("Memory"),
    descripcion: t("How much of the conversation it remembers and how much knowledge it searches to reply."),
  },
  {
    id: "chat-web",
    grupo: "canales",
    titulo: t("Web chat"),
    descripcion: t("The chat you can embed on your site so your visitors can talk to the assistant."),
  },
  {
    id: "multimedia",
    grupo: "canales",
    titulo: t("Media"),
    descripcion: t("Whether the assistant understands voice notes and images the customer sends."),
  },
  {
    id: "whatsapp-web",
    grupo: "canales",
    titulo: t("WhatsApp Web (SolversHub team)"),
    descripcion: t("Anti-ban policy for this business's unofficial channel. The business owner doesn't see it."),
  },
  {
    id: "cerebro",
    grupo: "avanzado",
    titulo: t("Brain"),
    descripcion: t("Which AI level and limits your new agents start with."),
  },
  {
    id: "agentspec",
    grupo: "avanzado",
    titulo: t("Account and provider"),
    descripcion: t("AI provider, BYOK key and eval runs. Each agent's flow, guardrails and tools are edited on its page."),
  },
  {
    id: "accesibilidad",
    grupo: "avanzado",
    titulo: t("Accessibility"),
    descripcion: t("Preferences just for you, in this browser."),
  },
]);

/** Secciones que comparten el formulario (y el único PUT) de identidad. */
export const SECCIONES_DE_IDENTIDAD: SeccionId[] = localizedList(() => SECCIONES.filter((s) => s.gruposIdentidad).map((s) => s.id));

/**
 * Claves que se muestran en una sección distinta a la de su grupo del catálogo. `brand_voice` se movió
 * a Voz y estilo; el override hace que también funcione mientras el backend viejo aún la manda en
 * Identidad (despliegue desfasado del panel y del core).
 */
const SECCION_POR_CLAVE: Partial<Record<string, SeccionId>> = { brand_voice: "voz" };

/** Sección que pinta una clave del catálogo, con los overrides de producto. */
export function seccionDeClave(clave: string, grupo?: GrupoCatalogo): SeccionId | undefined {
  return SECCION_POR_CLAVE[clave] ?? SECCIONES.find((s) => grupo && s.gruposIdentidad?.includes(grupo))?.id;
}

export function esSeccionDeIdentidad(id: SeccionId | null | undefined): boolean {
  return id != null && SECCIONES_DE_IDENTIDAD.includes(id);
}

export const SECCION_INICIAL: SeccionId = "identidad";

/**
 * Alias de `?tab=`: los ids de la antigua pantalla (`identity`, `skills`…) y los del panel clásico
 * (`identidad`, `habilidades`…). Los siguen usando enlaces de otras pantallas, el recorrido guiado y la
 * ayuda de sección, así que se mantienen aunque el parámetro nuevo sea `?seccion=`.
 */
export const ALIAS_TABS: Record<string, SeccionId> = {
  identity: "identidad",
  identidad: "identidad",
  brain: "cerebro",
  cerebro: "cerebro",
  memory: "memoria",
  memoria: "memoria",
  advanced: "agentspec",
  avanzado: "agentspec",
  "web-chat": "chat-web",
  "chat-web": "chat-web",
  media: "multimedia",
  multimedia: "multimedia",
  a11y: "accesibilidad",
  accesibilidad: "accesibilidad",
  "datos-cliente": "datos-cliente",
  "datos-del-cliente": "datos-cliente",
  pagos: "pagos",
  payments: "pagos",
  waweb: "whatsapp-web",
  "whatsapp-web": "whatsapp-web",
};

const IDS = localized(() => new Set<string>(SECCIONES.map((s) => s.id)));

/** `?seccion=` gana a `?tab=`; ambos aceptan alias. Un valor desconocido cae en la sección inicial. */
export function resolverSeccion(
  pedido: { seccion?: string | null; tab?: string | null } | string | null | undefined,
  disponibles?: ReadonlySet<SeccionId>,
): SeccionId {
  const crudos = typeof pedido === "string" ? [pedido] : [pedido?.seccion, pedido?.tab];
  for (const crudo of crudos) {
    if (!crudo) continue;
    const id = IDS.has(crudo) ? (crudo as SeccionId) : ALIAS_TABS[crudo];
    if (id && (!disponibles || disponibles.has(id))) return id;
  }
  return SECCION_INICIAL;
}

/**
 * Secciones que se muestran: WhatsApp Web solo existe para el master (el catálogo no la trae al resto) y
 * Cuenta y proveedor es del equipo técnico (CFG-04): LLM propio y evals.
 */
export function seccionesVisibles({ waweb, agentspec = false }: { waweb: boolean; agentspec?: boolean }): Seccion[] {
  return SECCIONES.filter((s) => (s.id !== "whatsapp-web" || waweb) && (s.id !== "agentspec" || agentspec));
}

export function seccionPorId(id: SeccionId): Seccion {
  return SECCIONES.find((s) => s.id === id) ?? SECCIONES[0];
}

/**
 * Query string con la sección elegida: conserva los demás parámetros y retira `tab`, que ya no
 * manda (si quedara, un enlace copiado con ambos sería ambiguo).
 */
export function consultaConSeccion(consulta: string, id: SeccionId): string {
  const parametros = new URLSearchParams(consulta);
  parametros.delete("tab");
  parametros.set("seccion", id);
  return `?${parametros.toString()}`;
}

/**
 * Secciones de identidad donde hay campos de esas claves. Sirve para errores y para cambios: las
 * secciones de identidad guardan juntas (un solo PUT), así que ambos pueden estar en una sección
 * que la persona no está viendo.
 */
export function seccionesDeClaves(
  claves: readonly string[],
  grupoDe: (clave: string) => GrupoCatalogo | undefined,
): SeccionId[] {
  const encontradas = new Set<SeccionId>();
  for (const clave of claves) {
    const seccion = seccionDeClave(clave, grupoDe(clave));
    if (seccion) encontradas.add(seccion);
  }
  return SECCIONES.filter((s) => encontradas.has(s.id)).map((s) => s.id);
}

/** Alias histórico: los errores de validación usan la misma repartición que los cambios. */
export function seccionesConErrores(
  claves: string[],
  grupoDe: (clave: string) => GrupoCatalogo | undefined,
): SeccionId[] {
  return seccionesDeClaves(claves, grupoDe);
}

/** Quien puede cambiar la configuración: master o permiso `settings` en escritura. */
export function puedeEditarConfiguracion(
  me: Parameters<typeof puedeEditarDatosCliente>[0],
): boolean {
  return puedeEditarDatosCliente(me);
}

/** Comparación profunda e independiente del orden de las claves, para saber si un formulario cambió. */
export function igualProfundo(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((x, i) => igualProfundo(x, b[i]));
  }
  const ka = Object.keys(a as object);
  const kb = Object.keys(b as object);
  return (
    ka.length === kb.length &&
    ka.every((k) => k in (b as object) && igualProfundo((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]))
  );
}
