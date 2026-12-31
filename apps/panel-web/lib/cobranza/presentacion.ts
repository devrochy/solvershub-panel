import { estadoLegible, type StatusMap } from "@/components/domain/status-badge";
import { ZONA_POR_DEFECTO } from "@/lib/fechas";
import { formatCop, formatDate, formatDateTime, formatNumber } from "@/lib/format";
import { localized, t } from "@/lib/i18n";

/** Una sola fuente para cómo se leen los valores de Cobranza: el backend los manda como enums. */

export const RIESGO_STATUS: StatusMap = localized(() => ({
  blanco: { label: t("No risk"), variant: "neutral" },
  azul: { label: t("Following up"), variant: "accent" },
  rojo: { label: t("High risk"), variant: "danger" },
}));

export const CARTERA_STATUS: StatusMap = localized(() => ({
  activo: { label: t("Active"), variant: "success" },
  activa: { label: t("Active"), variant: "success" },
  inactivo: { label: t("Inactive||inactiva"), variant: "neutral" },
  inactiva: { label: t("Inactive||inactiva"), variant: "neutral" },
}));

export const GESTOR_STATUS: StatusMap = localized(() => ({
  activo: { label: t("Active||activo"), variant: "success" },
  inactivo: { label: t("Inactive"), variant: "neutral" },
}));

export const PROMESA_STATUS: StatusMap = localized(() => ({
  pendiente: { label: t("Pending"), variant: "warning" },
  cumplida: { label: t("Kept"), variant: "success" },
  incumplida: { label: t("Broken"), variant: "danger" },
}));

export const MOVIMIENTO_STATUS: StatusMap = localized(() => ({
  pago: { label: t("Payment"), variant: "success" },
  abono: { label: t("Payment||abono"), variant: "accent" },
}));

export const INYECCION_STATUS: StatusMap = localized(() => ({
  activa: { label: t("Active"), variant: "success" },
  eliminada: { label: t("Deleted"), variant: "neutral" },
}));

export const PRESTAMO_STATUS: StatusMap = localized(() => ({
  vigente: { label: t("Current"), variant: "accent" },
  liquidado: { label: t("Settled"), variant: "success" },
  cancelado: { label: t("Canceled||cancelado"), variant: "neutral" },
}));

export const OPERACION_STATUS: StatusMap = localized(() => ({
  crear: { label: t("Creation"), variant: "success" },
  editar: { label: t("Edit||edicion"), variant: "warning" },
  eliminar: { label: t("Deletion"), variant: "danger" },
}));

export function etiquetaDeRiesgo(riesgo: string): string {
  return RIESGO_STATUS[riesgo]?.label ?? estadoLegible(riesgo);
}

const METODOS: Record<string, string> = localized(() => ({
  efectivo: t("Cash"),
  nequi: "Nequi",
  daviplata: "Daviplata",
  transferencia: t("Bank transfer"),
  tarjeta: t("Card||tarjeta"),
}));

export function metodoDePago(metodo: string): string {
  return metodo ? (METODOS[metodo] ?? estadoLegible(metodo)) : "—";
}

const ENTIDADES: Record<string, string> = localized(() => ({
  inyeccion: t("Cash injection"),
  prestamo: t("Loan"),
}));

export function entidadLegible(entidad: string): string {
  return ENTIDADES[entidad] ?? estadoLegible(entidad);
}

/** Quién pactó una promesa, para leer «Pactó el agente». */
export function quienPacto(creadoPor: string): string {
  if (creadoPor === "ia" || creadoPor === "agente") return t("the agent");
  if (creadoPor === "gestor") return t("the collector");
  if (creadoPor === "propietario") return t("the owner");
  return creadoPor;
}

/** Qué cubre una promesa. `null` en la promesa corriente sin alcance: no hay nada que aclarar. */
export function loQueCubre(alcance: string | null | undefined, tipo: string): string | null {
  if (alcance === "vencido") return t("Overdue installments");
  if (alcance === "saldo_total") return t("Total balance");
  if (tipo === "abono_parcial") return t("Partial payment");
  if (tipo === "refinanciacion") return t("Refinancing");
  return null;
}

/** El resumen trae los montos ya formateados («48.350.000») y sin moneda. */
export function montoDeResumen(valor: string | undefined): number {
  return Number((valor ?? "0").replace(/\./g, "").replace(",", ".")) || 0;
}

/** Las fechas con hora de la API llegan como «2026-11-08 17:10», en UTC. */
export function fechaHoraDeApi(
  valor: string | null | undefined,
  timeZone: string = ZONA_POR_DEFECTO,
): string {
  if (!valor) return "—";
  if (/^\d{4}-\d{2}-\d{2}$/.test(valor)) return formatDate(valor, timeZone);
  return formatDateTime(
    /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(valor) ? `${valor.replace(" ", "T")}:00Z` : valor,
    timeZone,
  );
}

const CAMPOS: Record<string, string> = localized(() => ({
  valor_esperado: t("Value"),
  vence: t("Due date"),
  estatus: t("Status"),
  metodo: t("Method"),
  num_cuotas: t("Installments"),
  numero: t("Installment number"),
  km: t("Kilometers"),
  prestamos_vigentes: t("Active loans"),
  cobrado_dia: t("Collected today"),
  telefono: t("Phone"),
  telefono_whatsapp: t("WhatsApp phone"),
  tipo_documento: t("ID type"),
  numero_documento: t("Document number"),
}));

const CAMPOS_DE_DINERO = new Set(["valor", "valor_esperado", "saldo", "mora", "gastos", "cobrado", "cobrado_dia", "caja", "caja_final"]);

export function campoLegible(campo: string): string {
  return CAMPOS[campo] ?? estadoLegible(campo);
}

function valorLegible(campo: string, valor: unknown): string {
  if (valor === null || valor === undefined || valor === "") return "—";
  if (typeof valor === "boolean") return valor ? t("Yes") : "No";
  if (typeof valor === "number") return CAMPOS_DE_DINERO.has(campo) ? formatCop(valor) : formatNumber(valor);
  if (campo === "vence") return formatDate(String(valor));
  if (campo === "estado" || campo === "estatus" || campo === "resultado") return estadoLegible(String(valor));
  if (campo === "metodo") return metodoDePago(String(valor));
  return String(valor);
}

function esCampoInterno(campo: string): boolean {
  return campo === "id" || campo.endsWith("_id");
}

/** Cada campo que cambió, escrito para leerse: «Valor: $ 50.000 → $ 45.000». */
export function cambiosDeAuditoria(
  antes: Record<string, unknown> | null,
  despues: Record<string, unknown> | null,
): string[] {
  const campos = [...new Set([...Object.keys(antes ?? {}), ...Object.keys(despues ?? {})])].filter((c) => !esCampoInterno(c));
  return campos.flatMap((campo) => {
    const previo = antes?.[campo];
    const nuevo = despues?.[campo];
    const etiqueta = campoLegible(campo);
    if (antes && despues && campo in antes && campo in despues) {
      return previo === nuevo ? [] : [`${etiqueta}: ${valorLegible(campo, previo)} → ${valorLegible(campo, nuevo)}`];
    }
    return [`${etiqueta}: ${valorLegible(campo, campo in (despues ?? {}) ? nuevo : previo)}`];
  });
}

/** Las cifras de un cierre del día, con nombre; los conteos anidados van a la misma línea. */
export function cifrasDelCierre(datos: Record<string, unknown>): string {
  const partes: string[] = [];
  for (const [campo, valor] of Object.entries(datos)) {
    if (valor === null || valor === undefined) continue;
    if (typeof valor === "object") {
      for (const [interno, numero] of Object.entries(valor as Record<string, unknown>)) {
        if (typeof numero !== "object") partes.push(`${campoLegible(interno)}: ${valorLegible(interno, numero)}`);
      }
    } else {
      partes.push(`${campoLegible(campo)}: ${valorLegible(campo, valor)}`);
    }
  }
  return partes.join(" · ") || "—";
}

/** Mora de una ruta en días, como se dice: «Al día», «1 día», «12 días». */
export function diasDeMora(dias: number): string {
  if (dias <= 0) return t("Up to date");
  return dias === 1 ? t("1 day") : t("{number} days", { number: formatNumber(dias) });
}
