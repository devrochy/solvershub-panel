/**
 * Bandeja de reportes de clientes para el equipo de SolversHub (SPEC-54, HU-FB-06, ADR-0213).
 *
 * Ver la bandeja: quien actúa como master (master, o tester en test). Tomar, aprobar y rechazar: solo
 * `role === "master"`; el tester recibe 403 del servidor, así que el panel ni le ofrece las acciones.
 */
import type { StatusMap } from "@/components/domain/status-badge";
import type { FeedbackAprobarIn, FeedbackRechazarIn } from "@/lib/api/types";
import { formatNumber } from "@/lib/format";
import { localeTag, localized, t } from "@/lib/i18n";

type ConRol = { role?: string | null } | null | undefined;

/** Ver la bandeja y el detalle (`actua_como_master` del core). */
export function veBandejaDeReportes(me: ConRol): boolean {
  return me?.role === "master" || me?.role === "tester";
}

/** Tomar, aprobar y rechazar (`role == "master"` estricto, ADR-0213 §8). */
export function decideReportes(me: ConRol): boolean {
  return me?.role === "master";
}

export const ESTADOS_DE_REPORTE = ["recibido", "en_revision", "aprobado", "rechazado"] as const;
export const TIPOS_DE_REPORTE = ["error", "mejora", "idea"] as const;
export const MOTIVOS_DE_RECHAZO = ["duplicado", "no_reproducible", "fuera_de_alcance", "informacion_insuficiente", "otro"] as const;

export type EstadoDeReporte = (typeof ESTADOS_DE_REPORTE)[number];
export type TipoDeReporte = (typeof TIPOS_DE_REPORTE)[number];
export type MotivoDeRechazo = (typeof MOTIVOS_DE_RECHAZO)[number];

export const FEEDBACK_STATUS: StatusMap = localized(() => ({
  recibido: { label: t("Received"), variant: "warning" },
  en_revision: { label: t("In review"), variant: "accent" },
  aprobado: { label: t("Approved"), variant: "success" },
  rechazado: { label: t("Rejected||rechazado"), variant: "neutral" },
}));

export const TIPO_LABEL: Record<TipoDeReporte, string> = localized(() => ({ error: "Error", mejora: t("Improvement"), idea: "Idea" }));

export const MOTIVO_LABEL: Record<MotivoDeRechazo, string> = localized(() => ({
  duplicado: t("Duplicate"),
  no_reproducible: t("Couldn't reproduce it"),
  fuera_de_alcance: t("Out of scope"),
  informacion_insuficiente: t("Missing information"),
  otro: t("Other"),
}));

/**
 * Topes de la bonificación (ADR-0213 §4: `FEEDBACK_CREDITOS_MAX_REPORTE` y `FEEDBACK_CREDITOS_MAX_MES_NEGOCIO`).
 * La API no los expone: estos son los valores por defecto del core y sirven de guía en el modal. La fuente
 * autoritativa es el 422 del servidor, que trae el máximo y lo disponible en `details`.
 */
export const TOPE_POR_REPORTE = 5000;
export const TOPE_MENSUAL_POR_NEGOCIO = 10000;

export const LIMITE_DE_LA_BANDEJA = 25;

/** Tipos de adjunto que el panel muestra (perfil `feedback` del core: imágenes y PDF). */
export const MIMES_DE_ADJUNTO = new Set(["image/png", "image/jpeg", "image/webp", "image/gif", "application/pdf"]);

/** Adjunto servido por el BFF desde el mismo origen (la URL firmada del backend no sale al navegador). */
export function urlDeAdjunto(reporteId: string, adjuntoId: string): string {
  return `/api/platform/feedback/reports/${reporteId}/attachments/${adjuntoId}`;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function esUuid(valor: unknown): valor is string {
  return typeof valor === "string" && UUID.test(valor);
}

export type FiltrosDeBandeja = { estado?: string; tipo?: string; tenant_id?: string; cursor?: string };

/**
 * Consulta de la bandeja para la API: solo los filtros válidos (los enums, un UUID de negocio y un cursor
 * acotado). Lo demás se descarta, así un enlace manipulado no llega al backend.
 */
export function consultaDeBandeja(sp: FiltrosDeBandeja, limit = LIMITE_DE_LA_BANDEJA): string {
  const qs = new URLSearchParams();
  if (sp.estado && (ESTADOS_DE_REPORTE as readonly string[]).includes(sp.estado)) qs.set("estado", sp.estado);
  if (sp.tipo && (TIPOS_DE_REPORTE as readonly string[]).includes(sp.tipo)) qs.set("tipo", sp.tipo);
  if (esUuid(sp.tenant_id)) qs.set("tenant_id", sp.tenant_id);
  if (sp.cursor && sp.cursor.length <= 200 && /^[A-Za-z0-9_=-]+$/.test(sp.cursor)) qs.set("cursor", sp.cursor);
  qs.set("limit", String(Math.min(50, Math.max(1, Math.trunc(limit) || LIMITE_DE_LA_BANDEJA))));
  return `?${qs.toString()}`;
}

/** Enlace de la bandeja con los filtros dados (sin cursor: cambiar un filtro vuelve a la primera página). */
export function enlaceDeBandeja(sp: FiltrosDeBandeja, cambio: Partial<FiltrosDeBandeja> = {}): string {
  const todo = { ...sp, cursor: undefined, ...cambio };
  const qs = new URLSearchParams();
  for (const clave of ["estado", "tipo", "tenant_id", "cursor"] as const) {
    const v = todo[clave];
    if (v) qs.set(clave, v);
  }
  return `/platform/feedback${qs.size ? `?${qs.toString()}` : ""}`;
}

// ------------------------------------------------------------------------------- cuerpos del BFF
type Validado<T> = { ok: true; cuerpo: T } | { ok: false; error: string };

/** Aprobar: solo `{ creditos }`, entero mayor que 0. Los topes los valida el servidor. */
export function validarAprobacion(json: unknown): Validado<FeedbackAprobarIn> {
  const creditos = (json as { creditos?: unknown } | null)?.creditos;
  if (typeof creditos !== "number" || !Number.isInteger(creditos) || creditos <= 0) {
    return { ok: false, error: t("Enter the credits as a whole number greater than 0.") };
  }
  return { ok: true, cuerpo: { creditos } };
}

/** Rechazar: motivo del catálogo, texto para el cliente (3 a 500), nota interna opcional y el original si es duplicado. */
export function validarRechazo(json: unknown): Validado<FeedbackRechazarIn> {
  const j = (json ?? {}) as Record<string, unknown>;
  const motivo_codigo = j.motivo_codigo;
  if (typeof motivo_codigo !== "string" || !(MOTIVOS_DE_RECHAZO as readonly string[]).includes(motivo_codigo)) {
    return { ok: false, error: t("Choose the reason for rejection.") };
  }
  const motivo = typeof j.motivo === "string" ? j.motivo.trim() : "";
  if (motivo.length < 3 || motivo.length > 500) {
    return { ok: false, error: t("The text for the customer must be between 3 and 500 characters.") };
  }
  const nota = typeof j.nota_interna === "string" ? j.nota_interna.trim() : "";
  if (nota.length > 2000) return { ok: false, error: t("The internal note allows up to 2000 characters.") };
  const duplicado = typeof j.duplicado_de === "string" ? j.duplicado_de.trim() : "";
  if (duplicado && !esUuid(duplicado)) return { ok: false, error: t("The original report ID isn't valid.") };
  if (motivo_codigo === "duplicado" && !duplicado) {
    return { ok: false, error: t("Enter the original report ID.") };
  }
  return {
    ok: true,
    cuerpo: {
      motivo_codigo: motivo_codigo as MotivoDeRechazo,
      motivo,
      ...(nota ? { nota_interna: nota } : {}),
      ...(motivo_codigo === "duplicado" ? { duplicado_de: duplicado } : {}),
    },
  };
}

// --------------------------------------------------------------------------------- errores
export type ErrorDelBff = { error?: unknown; code?: unknown; details?: unknown };

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? formatNumber(v) : null);

/**
 * Mensaje claro para los errores de la revisión (ADR-0213). `recargar` = el reporte cambió en el
 * servidor (otro master lo decidió o lo tomó): la vista se refresca para mostrar su estado real.
 */
export function mensajeDeRevision(status: number, json: ErrorDelBff | null): { mensaje: string; recargar: boolean } {
  const code = typeof json?.code === "string" ? json.code : "";
  const d = (json?.details ?? {}) as Record<string, unknown>;
  const servidor = typeof json?.error === "string" && json.error ? json.error : null;
  switch (code) {
    case "reporte_ya_decidido": {
      const estado = typeof d.estado === "string" ? FEEDBACK_STATUS[d.estado]?.label.toLowerCase() : null;
      return { mensaje: t("This report was already decided{value}. We updated the view with its actual status.", { value: estado ? ` (${estado})` : "" }), recargar: true };
    }
    case "reporte_ya_tomado":
      return { mensaje: t("Someone else on the team already took this report. We updated the view."), recargar: true };
    case "tope_reporte_excedido": {
      const maximo = num(d.maximo);
      return { mensaje: maximo ? t("The amount exceeds the limit per report ({maximo} credits). Enter a smaller amount.", { maximo }) : t("The amount exceeds the limit per report. Enter a smaller amount."), recargar: false };
    }
    case "tope_mensual_excedido": {
      const maximo = num(d.maximo);
      const regalado = num(d.regalado);
      const disponible = num(d.disponible);
      const partes = [
        maximo && t("the monthly limit is {maximo} credits", { maximo }),
        regalado && t("{regalado} already gifted", { regalado }),
        disponible && t("{disponible} left", { disponible }),
      ].filter(Boolean);
      return {
        mensaje: t("The amount exceeds this business's monthly gift limit{value}.", { value: partes.length ? `: ${partes.join(", ")}` : "" }),
        recargar: false,
      };
    }
    case "monto_invalido":
      return { mensaje: t("Enter the credits as a whole number greater than 0."), recargar: false };
    case "sin_ciclo_de_creditos":
      return { mensaje: t("The business doesn't have an active credit cycle, so it can't be gifted credits now."), recargar: false };
    case "duplicado_sin_original":
    case "duplicado_invalido":
    case "duplicado_sin_motivo":
      return { mensaje: servidor ?? t("Check the original report ID."), recargar: false };
    case "abono_inconsistente":
      return { mensaje: t("Couldn't credit the gift and the approval was undone. Try again."), recargar: true };
  }
  if (status === 403) return { mensaje: t("Only the master decides reports."), recargar: false };
  if (status === 404) return { mensaje: t("That report no longer exists."), recargar: true };
  return { mensaje: servidor ?? t("Couldn't complete the action. Try again."), recargar: false };
}

/** «hace 3 h», «hace 2 d»: la antigüedad de un reporte en la bandeja. */
export function antiguedad(iso: string | null | undefined, ahora: Date = new Date()): string {
  if (!iso) return "—";
  const segundos = Math.max(0, Math.round((ahora.getTime() - new Date(iso).getTime()) / 1000));
  if (segundos < 60) return t("a moment ago");
  if (segundos < 3600) return t("{round} min ago", { round: Math.round(segundos / 60) });
  if (segundos < 86400) return t("{round} h ago", { round: Math.round(segundos / 3600) });
  return t("{round} d ago", { round: Math.round(segundos / 86400) });
}

/** Nombre visible de una persona del reporte: nombre, si no el correo, si no «Sin nombre». */
export function nombreDePersona(p: { nombre?: string | null; email?: string | null } | null | undefined): string {
  return p?.nombre?.trim() || p?.email?.trim() || t("Unnamed");
}

/** Tamaño de un adjunto: «340 KB», «2,1 MB». */
export function tamano(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toLocaleString(localeTag(), { maximumFractionDigits: 1 })} MB`;
}
