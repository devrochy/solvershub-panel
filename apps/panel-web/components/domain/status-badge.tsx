import { Badge } from "@/components/ui/badge";
import { localized, t } from "@/lib/i18n";

type Variant = "neutral" | "success" | "warning" | "danger" | "accent";

export type StatusMap = Record<string, { label: string; variant: Variant }>;

/** Mapa estado→etiqueta/variante por dominio (una sola fuente por concepto). */
export const CONVERSATION_STATUS: StatusMap = localized(() => ({
  open: { label: t("Open"), variant: "accent" },
  escalated: { label: t("Escalated"), variant: "warning" },
  closed: { label: t("Closed||cerrada"), variant: "neutral" },
  resolved: { label: t("Resolved"), variant: "neutral" },
}));

export const ESCALATION_STATUS: StatusMap = localized(() => ({
  pendiente: { label: t("Pending"), variant: "warning" },
  asignada: { label: t("Assigned"), variant: "accent" },
  resuelta: { label: t("Resolved"), variant: "success" },
  pending: { label: t("Pending"), variant: "warning" },
  assigned: { label: t("Assigned"), variant: "accent" },
  resolved: { label: t("Resolved"), variant: "success" },
}));

export const PLUGIN_STATUS: StatusMap = localized(() => ({
  active: { label: t("Active"), variant: "success" },
  configured: { label: t("Set up||configurada"), variant: "accent" },
  error: { label: "Error", variant: "danger" },
  detected: { label: t("Available"), variant: "neutral" },
}));

/** Gestor en campo (HU-COB-11). */
export const EN_CAMPO_STATUS: StatusMap = localized(() => ({
  en_linea: { label: t("Online"), variant: "success" },
  sin_senal: { label: t("No signal"), variant: "warning" },
  sin_jornada: { label: t("No shift"), variant: "neutral" },
}));

export const TENANT_STATUS: StatusMap = localized(() => ({
  active: { label: t("Active||activo"), variant: "success" },
  suspended: { label: t("Suspended"), variant: "warning" },
}));

export const PAYMENT_STATUS: StatusMap = localized(() => ({
  approved: { label: t("Approved"), variant: "success" },
  paid: { label: t("Paid"), variant: "success" },
  pending: { label: t("Pending"), variant: "warning" },
  declined: { label: t("Rejected||rechazado"), variant: "danger" },
  failed: { label: t("Failed||fallido"), variant: "danger" },
  // Pagos del plan (`subscription_payments`, ADR-0123): el backend los manda en español.
  aprobado: { label: t("Approved"), variant: "success" },
  pendiente: { label: t("Pending"), variant: "warning" },
  rechazado: { label: t("Rejected||rechazado"), variant: "danger" },
  anulado: { label: t("Voided"), variant: "neutral" },
  duplicado: { label: t("Double payment"), variant: "danger" },
}));

/**
 * Estado de la suscripción de un cliente (`pack_subscriptions`, ADR-0106). `trialing` es la prueba
 * del plan Free; `vencida` = un cobro quedó sin pagar pasados los días de gracia.
 */
export const SUBSCRIPTION_STATUS: StatusMap = localized(() => ({
  pendiente_pago: { label: t("Pending payment"), variant: "warning" },
  activa: { label: t("Active"), variant: "success" },
  trialing: { label: t("In trial"), variant: "accent" },
  pausada: { label: t("Paused"), variant: "warning" },
  vencida: { label: t("Expired"), variant: "danger" },
  cancelada: { label: t("Canceled"), variant: "neutral" },
}));

/** Lo que ve el negocio de una suscripción (SUS-06): un solo estado, la pausa por mora incluida. */
export const SUBSCRIPTION_SITUATION: StatusMap = localized(() => ({
  ...SUBSCRIPTION_STATUS,
  pendiente_pago: { label: t("Waiting for first payment"), variant: "warning" },
  pausada_mora: { label: t("Paused: past due"), variant: "warning" },
  pausada_negocio: { label: t("Paused by the business"), variant: "warning" },
}));

/**
 * Estado de un cobro de suscripción. No reutiliza `PAYMENT_STATUS`: el cobro solo es
 * `pendiente`, `pagado` o `anulado` (reemplazado por otro cambio de plan); no hay «rechazado».
 */
export const CHARGE_STATUS: StatusMap = localized(() => ({
  pendiente: { label: t("Pending"), variant: "warning" },
  pagado: { label: t("Paid"), variant: "success" },
  anulado: { label: t("Voided"), variant: "neutral" },
}));

/**
 * Estado de un cron de la plataforma (ADR-0183). «Sin historial» = el cron no guarda sus
 * ejecuciones exitosas (latido, outbox): no es «nunca corrió».
 */
export const CRON_STATUS: StatusMap = localized(() => ({
  ok: { label: t("Up to date"), variant: "success" },
  running: { label: t("Running"), variant: "accent" },
  failing: { label: t("Failing"), variant: "danger" },
  paused: { label: t("Paused||pausado"), variant: "warning" },
  never: { label: t("Never run"), variant: "neutral" },
  untracked: { label: t("No history"), variant: "neutral" },
}));

/** Resultado de una ejecución de un cron (`cron_runs.status`). */
export const CRON_RUN_STATUS: StatusMap = localized(() => ({
  success: { label: t("Successful"), variant: "success" },
  failed: { label: t("Failed||fallida"), variant: "danger" },
  running: { label: t("In progress"), variant: "accent" },
  skipped: { label: t("Skipped"), variant: "neutral" },
}));

/** Estado de una conexión de Meta (`meta_connections.status`, SPEC-08). */
export const META_CONNECTION_STATUS: StatusMap = localized(() => ({
  draft: { label: t("Draft"), variant: "neutral" },
  pending: { label: t("Pending"), variant: "warning" },
  connected: { label: t("Connected||conectada"), variant: "success" },
  degraded: { label: t("Degraded"), variant: "warning" },
  revoked: { label: t("Paused"), variant: "neutral" },
  error: { label: "Error", variant: "danger" },
}));

const ESTADO_COMUN: Record<string, string> = localized(() => ({
  open: t("Open"),
  closed: t("Closed||cerrada"),
  escalated: t("Escalated"),
  resolved: t("Resolved"),
  pending: t("Pending"),
  assigned: t("Assigned"),
  active: t("Active"),
  failed: t("Failed||fallida"),
}));

/** Texto para un estado fuera del mapa de su dominio: nunca se muestra el enum crudo. */
export function estadoLegible(value: string): string {
  const comun = ESTADO_COMUN[value];
  if (comun) return comun;
  const texto = value.replace(/[_-]+/g, " ").trim();
  return texto ? `${texto[0].toUpperCase()}${texto.slice(1)}` : t("No status");
}

export function StatusBadge({
  value,
  map,
  fallbackVariant = "neutral",
}: {
  value: string;
  map: StatusMap;
  fallbackVariant?: Variant;
}) {
  const entry = map[value];
  if (!entry && process.env.NODE_ENV === "development") {
    console.warn(`StatusBadge: falta «${value}» en el mapa de estados.`);
  }
  return <Badge variant={entry?.variant ?? fallbackVariant}>{entry?.label ?? estadoLegible(value)}</Badge>;
}

/** Estado binario activo/inactivo con etiquetas propias del dominio. */
export function BinaryBadge({
  active,
  activeLabel = t("Active||activo"),
  inactiveLabel = t("Inactive"),
  tone = "success",
}: {
  active: boolean;
  activeLabel?: string;
  inactiveLabel?: string;
  tone?: Variant;
}) {
  return (
    <Badge variant={active ? tone : "neutral"}>{active ? activeLabel : inactiveLabel}</Badge>
  );
}
