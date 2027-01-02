/**
 * Promociones de plan (HU-SUB-34): descuentos que el cliente canjea con un código al inscribirse. Viven en
 * `pack-subscriptions` y se administran en Suscripciones › Planes › Promociones. Lógica pura: el fetch
 * vive en la página y en los diálogos.
 *
 * Reglas que fija el servidor y que aquí solo se anticipan para no dejar al dueño con un 422:
 * - Porcentaje de 1 a 99; un monto fijo descuenta un solo cobro; los períodos van de 1 a 12.
 * - El código (3 a 40: letras, números, - o _) es único por negocio (409 `codigo_duplicado`).
 * - Editar reemplaza la promoción completa, pero los canjes ya hechos conservan lo que se descontó.
 */
import type { PlanOut, PromocionBody, PromocionOut } from "@/lib/api/types";
import { formatMoney } from "@/lib/format";
import { localized, t } from "@/lib/i18n";

export const TIPOS_DE_DESCUENTO = ["porcentaje", "monto"] as const;
export type TipoDeDescuento = (typeof TIPOS_DE_DESCUENTO)[number];

const CODIGO_VALIDO = /^[A-Za-z0-9_-]{3,40}$/;

// ----------------------------------------------------------------------------- formulario
/** Lo que el dueño edita en el diálogo; los números y las fechas viajan como texto hasta validar. */
export type PromocionFormulario = {
  etiqueta: string;
  codigo: string;
  tipo_descuento: TipoDeDescuento;
  valor: string;
  periodos: string;
  /** Id del plan al que aplica; vacío = cualquier plan de pago. */
  plan_id: string;
  /** `YYYY-MM-DD` (primer día) o vacío. */
  desde: string;
  /** `YYYY-MM-DD` (último día, inclusive) o vacío. */
  hasta: string;
  max_canjes: string;
  activa: boolean;
};

export const PROMOCION_VACIA: PromocionFormulario = {
  etiqueta: "",
  codigo: "",
  tipo_descuento: "porcentaje",
  valor: "",
  periodos: "1",
  plan_id: "",
  desde: "",
  hasta: "",
  max_canjes: "",
  activa: true,
};

const DIA_EN_MS = 24 * 60 * 60 * 1000;

function aDiaLocal(fecha: Date): string {
  const mes = String(fecha.getMonth() + 1).padStart(2, "0");
  const dia = String(fecha.getDate()).padStart(2, "0");
  return `${fecha.getFullYear()}-${mes}-${dia}`;
}

/** `vigente_desde` del servidor → el día que se pinta en el campo de fecha. */
function diaDeInicio(valor: string | null | undefined): string {
  if (!valor) return "";
  const f = new Date(valor);
  return Number.isNaN(f.getTime()) ? "" : aDiaLocal(f);
}

/** `vigente_hasta` es exclusivo en el servidor (el instante en que deja de valer): el dueño ve el último día. */
function diaDeFin(valor: string | null | undefined): string {
  if (!valor) return "";
  const f = new Date(valor);
  return Number.isNaN(f.getTime()) ? "" : aDiaLocal(new Date(f.getTime() - DIA_EN_MS / 2));
}

export function formularioDePromocion(promo?: PromocionOut | null): PromocionFormulario {
  if (!promo) return PROMOCION_VACIA;
  return {
    etiqueta: promo.etiqueta,
    codigo: promo.codigo ?? "",
    tipo_descuento: promo.tipo_descuento,
    valor: String(promo.valor),
    periodos: String(promo.periodos),
    plan_id: promo.plan_id ?? "",
    desde: diaDeInicio(promo.vigente_desde),
    hasta: diaDeFin(promo.vigente_hasta),
    max_canjes: promo.max_canjes == null ? "" : String(promo.max_canjes),
    activa: promo.activa,
  };
}

function medianocheLocal(dia: string, sumarDias = 0): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dia);
  if (!m) return null;
  const f = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + sumarDias);
  return Number.isNaN(f.getTime()) ? null : f.toISOString();
}

export type CuerpoDePromocion = { cuerpo: PromocionBody } | { error: string };

/** Cuerpo de `POST/PUT /promociones`. Valida lo mismo que el servidor, con mensajes para el dueño. */
export function cuerpoDePromocion(f: PromocionFormulario): CuerpoDePromocion {
  const etiqueta = f.etiqueta.trim();
  if (!etiqueta) return { error: t("Enter the promotion name.") };
  const codigo = f.codigo.trim();
  if (codigo && !CODIGO_VALIDO.test(codigo)) {
    return { error: t("The code takes 3 to 40 letters, numbers, hyphens or underscores, with no spaces.") };
  }
  if (!TIPOS_DE_DESCUENTO.includes(f.tipo_descuento)) return { error: t("Choose the discount type.") };
  const valor = Number(f.valor);
  if (f.valor.trim() === "" || !Number.isFinite(valor) || valor <= 0) {
    return { error: t("The discount must be a number greater than 0.") };
  }
  if (f.tipo_descuento === "porcentaje" && (!Number.isInteger(valor) || valor > 99)) {
    return { error: t("A percentage is a whole number from 1 to 99.") };
  }
  const periodos = f.periodos.trim() === "" ? 1 : Number(f.periodos);
  if (!Number.isInteger(periodos) || periodos < 1 || periodos > 12) {
    return { error: t("The number of discounted charges is from 1 to 12.") };
  }
  if (f.tipo_descuento === "monto" && periodos > 1) {
    return { error: t("A fixed amount discounts a single charge.") };
  }
  let max: number | null = null;
  if (f.max_canjes.trim() !== "") {
    max = Number(f.max_canjes);
    if (!Number.isInteger(max) || max < 1) return { error: t("The redemption limit is a whole number from 1.") };
  }
  if (f.desde && f.hasta && f.hasta < f.desde) return { error: t("The promotion can't end before it starts.") };
  return {
    cuerpo: {
      etiqueta,
      codigo: codigo || null,
      tipo_descuento: f.tipo_descuento,
      valor,
      periodos: f.tipo_descuento === "monto" ? 1 : periodos,
      plan_id: f.plan_id || null,
      vigente_desde: f.desde ? medianocheLocal(f.desde) : null,
      // Exclusivo en el servidor: el último día elegido vale hasta que termina.
      vigente_hasta: f.hasta ? medianocheLocal(f.hasta, 1) : null,
      max_canjes: max,
      activa: f.activa,
    },
  };
}

/** `PromocionBody` de una promoción existente con otro estado: activar o desactivar sin abrir el diálogo. */
export function cuerpoDePromocionConEstado(promo: PromocionOut, activa: boolean): PromocionBody {
  return {
    etiqueta: promo.etiqueta,
    codigo: promo.codigo ?? null,
    tipo_descuento: promo.tipo_descuento,
    valor: promo.valor,
    periodos: promo.periodos,
    plan_id: promo.plan_id ?? null,
    vigente_desde: promo.vigente_desde ?? null,
    vigente_hasta: promo.vigente_hasta ?? null,
    max_canjes: promo.max_canjes ?? null,
    activa,
  };
}

// ----------------------------------------------------------------------------- textos
/** «20 % de descuento», «$ 10.000 de descuento»; con varios cobros: «… en los primeros 3 cobros». */
export function descuentoEnPalabras(
  promo: Pick<PromocionOut, "tipo_descuento" | "valor" | "periodos">,
  moneda = "COP",
): string {
  const base =
    promo.tipo_descuento === "porcentaje" ? `${promo.valor} % de descuento` : t("{money} off", { money: formatMoney(promo.valor, moneda) });
  if (promo.tipo_descuento === "monto" || promo.periodos <= 1) return t("{base} on the first charge", { base });
  return t("{base} on the first {periodos} charges", { base, periodos: promo.periodos });
}

export function textoDePlanDePromocion(promo: Pick<PromocionOut, "plan_id">, planes: Pick<PlanOut, "id" | "nombre">[]): string {
  if (!promo.plan_id) return t("Any paid plan");
  return planes.find((p) => p.id === promo.plan_id)?.nombre ?? t("A plan that no longer exists");
}

/** «Hasta 50 · quedan 12», «Sin tope · 3 usados». */
export function textoDeCupo(promo: Pick<PromocionOut, "max_canjes" | "canjes_usados" | "canjes_restantes">): string {
  const usados = promo.canjes_usados ?? 0;
  if (promo.max_canjes == null) return usados === 1 ? t("No limit · 1 redemption") : t("No limit · {usados} redemptions", { usados });
  const quedan = promo.canjes_restantes ?? Math.max(promo.max_canjes - usados, 0);
  return t("{usados} of {max_canjes} used · {quedan} left", { usados, max_canjes: promo.max_canjes, quedan });
}

export type EstadoDePromocion = "activa" | "pausada" | "agotada" | "programada" | "vencida";

/**
 * Lo que el cliente vería hoy al escribir el código. Primero lo que el dueño decidió (pausada), luego el cupo
 * y por último las fechas.
 */
export function estadoDePromocion(
  promo: Pick<PromocionOut, "activa" | "max_canjes" | "canjes_restantes" | "vigente_desde" | "vigente_hasta">,
  ahora: Date = new Date(),
): EstadoDePromocion {
  if (!promo.activa) return "pausada";
  if (promo.max_canjes != null && (promo.canjes_restantes ?? 1) <= 0) return "agotada";
  if (promo.vigente_desde && new Date(promo.vigente_desde) > ahora) return "programada";
  if (promo.vigente_hasta && new Date(promo.vigente_hasta) <= ahora) return "vencida";
  return "activa";
}

export const PROMOCION_ESTADO = localized(() => ({
  activa: { label: t("Active"), variant: "success" },
  pausada: { label: t("Paused"), variant: "neutral" },
  agotada: { label: t("Used up"), variant: "warning" },
  programada: { label: t("Scheduled"), variant: "accent" },
  vencida: { label: t("Expired"), variant: "neutral" },
} as const));

export const CANJE_ESTADO = localized(() => ({
  reservado: { label: t("Reserved"), variant: "warning" },
  confirmado: { label: t("Confirmed"), variant: "success" },
  agotado: { label: t("Discount applied"), variant: "neutral" },
  terminado: { label: t("Finished"), variant: "neutral" },
  liberado: { label: t("Released"), variant: "neutral" },
} as const));

export type AccionDePromocion = "pausar" | "activar" | "eliminar";

export const ACCION_DE_PROMOCION_EXITO: Record<AccionDePromocion, string> = localized(() => ({
  pausar: t("The promotion is paused: its code doesn't apply."),
  activar: t("The promotion applies again."),
  eliminar: t("Promotion deleted."),
}));

/** Confirmación de pausar, activar o eliminar: dice qué pasa con quienes ya la canjearon. */
export function confirmacionDeAccionDePromocion(accion: AccionDePromocion, promo: Pick<PromocionOut, "etiqueta">) {
  switch (accion) {
    case "pausar":
      return {
        title: t("Pause “{etiqueta}”?", { etiqueta: promo.etiqueta }),
        description:
          t("Its code stops applying to new sign-ups. Those who already redeemed it keep their discount. You can activate it again whenever you want."),
        confirmLabel: t("Pause"),
        destructive: false,
      };
    case "activar":
      return {
        title: t("Activate “{etiqueta}”?", { etiqueta: promo.etiqueta }),
        description: t("Its code applies again, within its validity period and redemption limit."),
        confirmLabel: t("Activate"),
        destructive: false,
      };
    case "eliminar":
      return {
        title: t("Delete “{etiqueta}”?", { etiqueta: promo.etiqueta }),
        description:
          t("Its code stops applying and disappears from this list. Those who already redeemed it keep what was discounted."),
        confirmLabel: t("Delete promotion"),
        destructive: true,
      };
  }
}
