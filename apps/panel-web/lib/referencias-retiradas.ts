/**
 * Referencias retiradas en agentes y releases (HU-AOS-59): lógica pura del aviso, solo lectura.
 *
 * Una versión de agente publicada o una release guardan nombres de acciones y procedimientos; si el
 * código retira uno, el agente sigue apuntando a algo que ya no existe. La API lo detecta y el panel
 * solo avisa (decisión del dueño, 2026-11-03): no hay botón de corregir. Los textos (`message`) llegan
 * escritos en palabras simples; `code`, `path` y `field` son localizadores técnicos que el dueño no ve.
 */
import type {
  AgentRetiredNotices,
  RetiredAsideConnection,
  RetiredNotice,
  RetiredReferenceRow,
  RetiredReferencesReport,
} from "@/lib/api/types";
import { joinList, localized, t } from "@/lib/i18n";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function esUuid(valor: string): boolean {
  return UUID.test(valor);
}

function plural(n: number, uno: string, varios: string): string {
  return `${n} ${n === 1 ? uno : varios}`;
}

// ------------------------------------------------------------------ master

export const ETIQUETA_APARTE: Record<RetiredAsideConnection["reason"], string> = localized(() => ({
  borrada: t("Deleted connection"),
  playground: "Playground",
  integracion: t("Integration"),
}));

export const AYUDA_APARTE: Record<RetiredAsideConnection["reason"], string> = localized(() => ({
  borrada: t("The connection no longer exists: it keeps an old release that doesn't matter."),
  playground: t("It's for testing: it doesn't serve customers."),
  integracion: t("It's an integration: it doesn't produce customer conversations."),
}));

/** Titular del aviso del negocio: cuántos agentes y releases siguen nombrando algo retirado. */
export function resumenDelReporte(r: Pick<RetiredReferencesReport, "affected" | "agents_affected" | "releases_affected">): string {
  if (!r.affected) return t("No agent or release names anything retired.");
  return `${joinList([plural(r.agents_affected, t("affected agent"), t("affected agents")), plural(r.releases_affected, t("affected release"), t("affected releases"))])}.`;
}

export function etiquetaDeAlcance(row: Pick<RetiredReferenceRow, "scope" | "version">): string {
  if (row.scope === "draft") return t("Draft");
  if (row.scope === "release") return t("Active release");
  return row.version === null ? t("Published version") : t("Version {version}", { version: row.version });
}

export type GrupoDeAgente = { agente: string; filas: RetiredReferenceRow[] };

/** Filas agrupadas por agente (clave), en el orden en que llegan; dentro de cada grupo se conserva el orden. */
export function agruparPorAgente(filas: RetiredReferenceRow[]): GrupoDeAgente[] {
  const grupos = new Map<string, RetiredReferenceRow[]>();
  for (const fila of filas) grupos.set(fila.agent, [...(grupos.get(fila.agent) ?? []), fila]);
  return [...grupos].map(([agente, rows]) => ({ agente, filas: rows }));
}

// ------------------------------------------------------------------ dueño

export type RetiredNoticeEnCampo = Pick<RetiredNotice, "field" | "message">;

/** Dónde está la referencia, en palabras: el borrador bloquea publicar; lo demás ya está en uso. */
export function etiquetaDeAviso(scope: RetiredNotice["scope"]): string {
  if (scope === "draft") return t("In your draft");
  if (scope === "published") return t("In the last published version");
  return t("In what serves customers today");
}

/** Titular del aviso de un agente. */
export function titularDelAgente(a: Pick<AgentRetiredNotices, "blocks_publish" | "in_use" | "notices">): string | null {
  if (a.notices.length === 0) return null;
  if (a.blocks_publish) return t("This agent names something that no longer exists and can't be published until you remove it.");
  if (a.in_use) return t("This agent, as it serves customers today, names something that no longer exists.");
  return t("This agent's last published version names something that no longer exists.");
}

/**
 * Avisos del borrador como `{campo: texto}`, con las mismas claves que los errores del editor. Solo los
 * del borrador: el índice de `procedures[i]` de una versión publicada no es el del borrador.
 */
export function avisosDelBorrador(avisos: RetiredNotice[]): Record<string, string> {
  const salida: Record<string, string> = {};
  for (const a of avisos) {
    if (a.scope !== "draft") continue;
    salida[a.field] = salida[a.field] ? `${salida[a.field]} ${a.message}` : a.message;
  }
  return salida;
}

/**
 * Del 422 `invalid_spec` de publicar: `error.details.retired_references` como `[{field, message}]`
 * (llega en `details` del BFF). Ignora cualquier forma inesperada.
 */
export function referenciasDelError(details: unknown): RetiredNoticeEnCampo[] {
  if (!details || typeof details !== "object") return [];
  const lista = (details as { retired_references?: unknown }).retired_references;
  if (!Array.isArray(lista)) return [];
  return lista.flatMap((r) => {
    if (!r || typeof r !== "object") return [];
    const { field, message } = r as Record<string, unknown>;
    return typeof field === "string" && typeof message === "string" && message ? [{ field, message }] : [];
  });
}

/**
 * Errores de campos de acciones o playbooks (`tools[3].tool`, `playbooks[0]...`): el editor no tiene un
 * control por cada uno, así que se listan juntos en el paso Superpoderes.
 */
export function erroresDeAcciones(errores: Record<string, string>): string[] {
  return [...new Set(Object.entries(errores).filter(([campo]) => /^(tools|playbooks)\b/.test(campo)).map(([, m]) => m))];
}

/** Texto único de un resumen de avisos para la lista de agentes. */
export function resumenDeLaLista(afectados: number): string {
  return afectados === 1
    ? t("1 agent names something that no longer exists.")
    : t("{afectados} agents name something that no longer exists.", { afectados });
}
