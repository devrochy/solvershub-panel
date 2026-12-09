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
  if (!etiqueta) return { error: "Escribe el nombre de la promoción." };
  const codigo = f.codigo.trim();
  if (codigo && !CODIGO_VALIDO.test(codigo)) {
    return { error: "El código lleva de 3 a 40 letras, números, guiones o guion bajo, sin espacios." };
  }
  if (!TIPOS_DE_DESCUENTO.includes(f.tipo_descuento)) return { error: "Elige el tipo de descuento." };
  const valor = Number(f.valor);
  if (f.valor.trim() === "" || !Number.isFinite(valor) || valor <= 0) {
    return { error: "El descuento tiene que ser un número mayor a 0." };
  }
  if (f.tipo_descuento === "porcentaje" && (!Number.isInteger(valor) || valor > 99)) {
    return { error: "Un porcentaje es un número entero de 1 a 99." };
  }
  const periodos = f.periodos.trim() === "" ? 1 : Number(f.periodos);
  if (!Number.isInteger(periodos) || periodos < 1 || periodos > 12) {
    return { error: "Los cobros que descuenta son de 1 a 12." };
  }
  if (f.tipo_descuento === "monto" && periodos > 1) {
    return { error: "Un monto fijo descuenta un solo cobro." };
  }
  let max: number | null = null;
  if (f.max_canjes.trim() !== "") {
    max = Number(f.max_canjes);
    if (!Number.isInteger(max) || max < 1) return { error: "El tope de canjes es un número entero desde 1." };
  }
  if (f.desde && f.hasta && f.hasta < f.desde) return { error: "La promoción no puede terminar antes de empezar." };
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
    promo.tipo_descuento === "porcentaje" ? `${promo.valor} % de descuento` : `${formatMoney(promo.valor, moneda)} de descuento`;
  if (promo.tipo_descuento === "monto" || promo.periodos <= 1) return `${base} en el primer cobro`;
  return `${base} en los primeros ${promo.periodos} cobros`;
}

export function textoDePlanDePromocion(promo: Pick<PromocionOut, "plan_id">, planes: Pick<PlanOut, "id" | "nombre">[]): string {
  if (!promo.plan_id) return "Cualquier plan de pago";
  return planes.find((p) => p.id === promo.plan_id)?.nombre ?? "Un plan que ya no existe";
}

/** «Hasta 50 · quedan 12», «Sin tope · 3 usados». */
export function textoDeCupo(promo: Pick<PromocionOut, "max_canjes" | "canjes_usados" | "canjes_restantes">): string {
  const usados = promo.canjes_usados ?? 0;
  if (promo.max_canjes == null) return usados === 1 ? "Sin tope · 1 canje" : `Sin tope · ${usados} canjes`;
  const quedan = promo.canjes_restantes ?? Math.max(promo.max_canjes - usados, 0);
  return `${usados} de ${promo.max_canjes} usados · quedan ${quedan}`;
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

export const PROMOCION_ESTADO = {
  activa: { label: "Activa", variant: "success" },
  pausada: { label: "Pausada", variant: "neutral" },
  agotada: { label: "Agotada", variant: "warning" },
  programada: { label: "Programada", variant: "accent" },
  vencida: { label: "Vencida", variant: "neutral" },
} as const;

export const CANJE_ESTADO = {
  reservado: { label: "Reservado", variant: "warning" },
  confirmado: { label: "Confirmado", variant: "success" },
  agotado: { label: "Descuento aplicado", variant: "neutral" },
  terminado: { label: "Terminado", variant: "neutral" },
  liberado: { label: "Liberado", variant: "neutral" },
} as const;

export type AccionDePromocion = "pausar" | "activar" | "eliminar";

export const ACCION_DE_PROMOCION_EXITO: Record<AccionDePromocion, string> = {
  pausar: "La promoción quedó en pausa: su código no aplica.",
  activar: "La promoción vuelve a aplicar.",
  eliminar: "Promoción eliminada.",
};

/** Confirmación de pausar, activar o eliminar: dice qué pasa con quienes ya la canjearon. */
export function confirmacionDeAccionDePromocion(accion: AccionDePromocion, promo: Pick<PromocionOut, "etiqueta">) {
  switch (accion) {
    case "pausar":
      return {
        title: `¿Pausar «${promo.etiqueta}»?`,
        description:
          "Su código deja de aplicar a inscripciones nuevas. Quienes ya la canjearon conservan su descuento. " +
          "Puedes volver a activarla cuando quieras.",
        confirmLabel: "Pausar",
        destructive: false,
      };
    case "activar":
      return {
        title: `¿Activar «${promo.etiqueta}»?`,
        description: "Su código vuelve a aplicar, dentro de su vigencia y su tope de canjes.",
        confirmLabel: "Activar",
        destructive: false,
      };
    case "eliminar":
      return {
        title: `¿Eliminar «${promo.etiqueta}»?`,
        description:
          "Su código deja de aplicar y desaparece de esta lista. Quienes ya la canjearon conservan lo que se les descontó.",
        confirmLabel: "Eliminar promoción",
        destructive: true,
      };
  }
}
