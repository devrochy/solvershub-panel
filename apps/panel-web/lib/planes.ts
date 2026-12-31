/**
 * Planes de suscripción (SPEC-43, HU-SUB-31): el catálogo vive en `pack-subscriptions` y se administra
 * en Suscripciones › Planes. Lógica pura: el fetch vive en la página y en el diálogo.
 *
 * Reglas que fija el servidor y que aquí solo se anticipan para no dejar al dueño con un 422:
 * - D-16: solo un plan de $0 tiene días de prueba.
 * - El código es único por negocio (409 `codigo_duplicado`).
 * - Editar reemplaza el plan completo, pero las suscripciones ya inscritas conservan su precio.
 */
import type { MinimoPagoEnLineaOut, PlanBody, PlanOut } from "@/lib/api/types";
import { formatMoney } from "@/lib/format";
import { periodicidadLabel } from "@/lib/suscripciones-admin";
import { localized, t } from "@/lib/i18n";

export const PERIODICIDADES_DE_PLAN = ["mensual", "trimestral", "anual"] as const;
export type PeriodicidadDePlan = (typeof PERIODICIDADES_DE_PLAN)[number];

/** Cuántos períodos mensuales junta cada periodicidad: sirve para sugerir un plan más largo. */
const MESES_DEL_PLAN: Record<string, number> = { mensual: 1, trimestral: 3, anual: 12 };

export interface AlternativaDePlan {
  value: "trimestral" | "anual";
  label: string;
  /** Precio por período del plan más largo, con la cuenta hecha (precio × meses ÷ meses del actual). */
  precio: number;
}

export interface AvisoDeMinimo {
  mensaje: string;
  alternativas: AlternativaDePlan[];
  /** El negocio no tiene cuentas de transferencia: el cobro sin link no tendría cómo pagarse. */
  sinCuentas: boolean;
}

/**
 * Aviso del plan cuyo precio por período queda bajo el mínimo de pago en línea (HU-SUB-25). No bloquea
 * el guardado. El mínimo viene del servidor: aquí no hay ninguna cifra. Sin aviso si es gratis ($0),
 * si no hay mínimo (sin pasarela) o si está apagado (0).
 */
export function avisoDeMinimo(
  { precio, periodo }: { precio: number; periodo: string },
  info: Pick<MinimoPagoEnLineaOut, "minimo" | "cuentas_de_transferencia"> | null,
  moneda = "COP",
): AvisoDeMinimo | null {
  const meses = MESES_DEL_PLAN[periodo];
  const minimo = info?.minimo;
  if (!meses || !info || minimo == null || minimo <= 0) return null;
  if (!Number.isFinite(precio) || precio <= 0 || precio >= minimo) return null;
  const alternativas: AlternativaDePlan[] = [];
  for (const [value, mesesDelPlan] of [["trimestral", 3], ["anual", 12]] as const) {
    if (mesesDelPlan <= meses) continue;
    const total = Math.round(precio * (mesesDelPlan / meses));
    if (total >= minimo) alternativas.push({ value, label: periodicidadLabel(value), precio: total });
  }
  return {
    mensaje:
      t("This plan charges {money} per period and the minimum to pay online is {money2}. That charge can't have a payment link: it will be collected by bank transfer.", { money: formatMoney(precio, moneda), money2: formatMoney(minimo, moneda) }),
    alternativas,
    sinCuentas: info.cuentas_de_transferencia === 0,
  };
}

// ----------------------------------------------------------------------------- formulario
/** Lo que el dueño edita en el diálogo; los números viajan como texto hasta validar. */
export type PlanFormulario = {
  codigo: string;
  nombre: string;
  descripcion: string;
  precio: string;
  periodicidad: string;
  trial_dias: string;
  activo: boolean;
};

export const PLAN_VACIO: PlanFormulario = {
  codigo: "",
  nombre: "",
  descripcion: "",
  precio: "0",
  periodicidad: "mensual",
  trial_dias: "0",
  activo: true,
};

export function formularioDePlan(plan?: PlanOut | null): PlanFormulario {
  if (!plan) return PLAN_VACIO;
  return {
    codigo: plan.codigo,
    nombre: plan.nombre,
    descripcion: plan.descripcion ?? "",
    precio: String(plan.precio),
    periodicidad: plan.periodicidad,
    trial_dias: String(plan.trial_dias ?? 0),
    activo: plan.activo,
  };
}

/** D-16: la prueba solo existe en un plan de $0; con precio, el campo se apaga. */
export function permiteProbar(precio: string): boolean {
  const n = Number(precio);
  return precio.trim() !== "" && Number.isFinite(n) && n === 0;
}

export type CuerpoDePlan = { cuerpo: PlanBody } | { error: string };

/**
 * Cuerpo de `POST/PUT /planes`. `PUT` reemplaza el plan completo: lo que el formulario no edita
 * (moneda, orden, qué incluye y plan de la plataforma) se devuelve tal como está en `base`.
 */
export function cuerpoDePlan(
  f: PlanFormulario,
  base: Pick<PlanOut, "moneda" | "entitlements" | "plan_plataforma" | "orden"> | null,
  moneda = "COP",
): CuerpoDePlan {
  const codigo = f.codigo.trim();
  const nombre = f.nombre.trim();
  if (!codigo) return { error: t("Enter the plan code.") };
  if (!nombre) return { error: t("Enter the plan name.") };
  const precio = Number(f.precio);
  if (f.precio.trim() === "" || !Number.isFinite(precio) || precio < 0) {
    return { error: t("The price must be a number equal to or greater than 0.") };
  }
  if (!PERIODICIDADES_DE_PLAN.includes(f.periodicidad as PeriodicidadDePlan)) {
    return { error: t("Choose the plan's billing period.") };
  }
  const prueba = f.trial_dias.trim() === "" ? 0 : Number(f.trial_dias);
  if (!Number.isInteger(prueba) || prueba < 0 || prueba > 365) {
    return { error: t("Trial days must be a whole number between 0 and 365.") };
  }
  if (prueba > 0 && precio > 0) return { error: t("Only a $0 plan can have trial days.") };
  return {
    cuerpo: {
      codigo,
      nombre,
      descripcion: f.descripcion.trim(),
      precio,
      moneda: base?.moneda ?? moneda,
      periodicidad: f.periodicidad as PeriodicidadDePlan,
      trial_dias: prueba,
      entitlements: base?.entitlements ?? {},
      plan_plataforma: base?.plan_plataforma ?? null,
      activo: f.activo,
      orden: base?.orden ?? 0,
    },
  };
}

/** `PlanBody` de un plan existente con otro estado: para activar o desactivar sin abrir el diálogo. */
export function cuerpoConEstado(plan: PlanOut, activo: boolean): PlanBody {
  return {
    codigo: plan.codigo,
    nombre: plan.nombre,
    descripcion: plan.descripcion ?? "",
    precio: plan.precio,
    moneda: plan.moneda,
    periodicidad: plan.periodicidad,
    trial_dias: plan.trial_dias ?? 0,
    entitlements: plan.entitlements ?? {},
    plan_plataforma: plan.plan_plataforma ?? null,
    activo,
    orden: plan.orden ?? 0,
  };
}

// ----------------------------------------------------------------------------- textos
export function textoDePrueba(plan: Pick<PlanOut, "trial_dias">): string {
  const dias = plan.trial_dias ?? 0;
  if (dias <= 0) return t("No trial");
  return dias === 1 ? t("1 day") : t("{dias} days", { dias });
}

export const PLAN_ESTADO = localized(() => ({
  activo: { label: t("Active||activo"), variant: "success" },
  inactivo: { label: t("Not offered"), variant: "neutral" },
} as const));

export function estadoDelPlan(plan: Pick<PlanOut, "activo">): keyof typeof PLAN_ESTADO {
  return plan.activo ? "activo" : "inactivo";
}

export type AccionDePlan = "desactivar" | "activar" | "eliminar";

export const ACCION_DE_PLAN_EXITO: Record<AccionDePlan, string> = localized(() => ({
  desactivar: t("The plan is no longer offered to new customers."),
  activar: t("The plan is offered again."),
  eliminar: t("Plan deleted."),
}));

/** Confirmación de activar, desactivar o eliminar: dice qué pasa con quienes ya están inscritos. */
export function confirmacionDeAccionDePlan(accion: AccionDePlan, plan: Pick<PlanOut, "nombre">) {
  switch (accion) {
    case "desactivar":
      return {
        title: t("Stop offering “{nombre}”?", { nombre: plan.nombre }),
        description:
          t("It's no longer offered for signing up new customers. Those already enrolled keep their plan and keep paying. You can offer it again whenever you want."),
        confirmLabel: t("Stop offering"),
        destructive: false,
      };
    case "activar":
      return {
        title: t("Offer “{nombre}” again?", { nombre: plan.nombre }),
        description: t("It's offered again for signing up customers."),
        confirmLabel: t("Offer again"),
        destructive: false,
      };
    case "eliminar":
      return {
        title: t("Delete “{nombre}”?||eliminar", { nombre: plan.nombre }),
        description:
          t("It's no longer offered and disappears from this list. Those already enrolled keep being charged on the terms they joined with."),
        confirmLabel: t("Delete plan"),
        destructive: true,
      };
  }
}

/** Precio y período en una frase (SUS-10): «$ 49.900 al mes», «$ 120.000 cada 3 meses», «Gratis». */
export function precioEnPalabras(plan: Pick<PlanOut, "precio" | "moneda" | "periodicidad">): string {
  if (plan.precio <= 0) return t("Free||gratis");
  const cada: Record<string, string> = { mensual: t("per month"), trimestral: t("every 3 months"), anual: t("per year") };
  return `${formatMoney(plan.precio, plan.moneda)} ${cada[plan.periodicidad] ?? plan.periodicidad}`;
}
