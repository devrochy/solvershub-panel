/**
 * Plataforma → Referidos (SPEC-55, ADR-0214, HU-REF-12): configuración, interruptor y bandeja del master.
 * El servidor valida todo (rangos, techo duro por abono, 409 `ya_otorgado`); aquí solo se arma el cuerpo mínimo
 * y se traducen los errores a mensajes accionables.
 */
import type { ReferidoFila, ReferidosProgramaIn, ReferidosProgramaOut } from "@/lib/api/types";
import { ESTADOS_DE_REFERIDO, estadoValido } from "@/lib/referidos";

export const PLANES_CON_RECOMPENSA = ["basic", "premium", "empresarial"] as const;
export const PROVEEDORES = [
  { value: "wompi", label: "Wompi (pago con tarjeta o PSE)" },
  { value: "asistente", label: "Asistente (cobro por WhatsApp)" },
  { value: "plataforma", label: "Plataforma (cobro desde el panel)" },
] as const;
export const PLANES_MINIMOS = [
  { value: "free", label: "Cualquiera (incluido Free)" },
  { value: "basic", label: "Básico o superior" },
  { value: "premium", label: "Premium o superior" },
  { value: "empresarial", label: "Solo Empresarial" },
] as const;

export const LIMITE_DE_LA_BANDEJA = 25;
export const MOTIVO_MIN_ANULAR = 3;
export const MOTIVO_MAX = 300;

/** Campos enteros del programa, con su etiqueta y unidad. */
export const CAMPOS_ENTEROS = [
  { clave: "espera_dias", etiqueta: "Espera hasta el abono", unidad: "días", ayuda: "Días entre el primer pago del referido y el abono de los créditos.", min: 0 },
  { clave: "vigencia_atribucion_dias", etiqueta: "Vigencia del código", unidad: "días", ayuda: "Cuánto vale el código registrado por un prospecto antes de que se dé de alta.", min: 1 },
  { clave: "vigencia_pago_dias", etiqueta: "Plazo para el primer pago", unidad: "días", ayuda: "Tiempo que tiene el referido para pagar su primer plan.", min: 1 },
  { clave: "espera_sin_ciclo_max_dias", etiqueta: "Espera máxima sin ciclo", unidad: "días", ayuda: "Tope de espera si el referidor aún no tiene ciclo de consumo abierto.", min: 1 },
  { clave: "tope_otorgados_mes_referidor", etiqueta: "Referidos pagados por referidor al mes", unidad: "referidos", ayuda: "Más allá de este número el referido queda en espera hasta el mes siguiente.", min: 0 },
  { clave: "tope_creditos_mes_referidor", etiqueta: "Créditos por referidor al mes", unidad: "créditos", ayuda: "Tope de créditos que un referidor puede recibir en un mes.", min: 0 },
  { clave: "tope_creditos_mes_programa", etiqueta: "Créditos del programa al mes", unidad: "créditos", ayuda: "Tope global de créditos regalados por el programa en un mes.", min: 0 },
] as const;
export type ClaveEntera = (typeof CAMPOS_ENTEROS)[number]["clave"];

export type Recompensas = Record<string, { referidor: number; referido: number }>;

/** Valores editables del formulario: se arrancan de la configuración vigente. */
export type ValoresDelPrograma = {
  enteros: Record<ClaveEntera, number>;
  proveedores: string[];
  referidor_plan_minimo: string;
  recompensas: Recompensas;
  motivo: string;
};

export function valoresIniciales(p: ReferidosProgramaOut): ValoresDelPrograma {
  return {
    enteros: Object.fromEntries(CAMPOS_ENTEROS.map((c) => [c.clave, p[c.clave]])) as Record<ClaveEntera, number>,
    proveedores: [...p.proveedores_que_califican],
    referidor_plan_minimo: p.referidor_plan_minimo,
    recompensas: Object.fromEntries(
      PLANES_CON_RECOMPENSA.map((plan) => [plan, { referidor: p.recompensas[plan]?.referidor ?? 0, referido: p.recompensas[plan]?.referido ?? 0 }]),
    ),
    motivo: "",
  };
}

const mismos = (a: string[], b: string[]) => a.length === b.length && [...a].sort().every((v, i) => v === [...b].sort()[i]);

/**
 * Solo lo que cambió (la API es un parche parcial: lo que no viene no cambia). Sin cambios devuelve `null`
 * y el botón de guardar queda apagado. El motivo viaja solo si lo escribieron.
 */
export function cambiosDelPrograma(actual: ReferidosProgramaOut, v: ValoresDelPrograma): ReferidosProgramaIn | null {
  const cambios: ReferidosProgramaIn = {};
  for (const c of CAMPOS_ENTEROS) if (v.enteros[c.clave] !== actual[c.clave]) cambios[c.clave] = v.enteros[c.clave];
  if (!mismos(v.proveedores, actual.proveedores_que_califican)) cambios.proveedores_que_califican = v.proveedores;
  if (v.referidor_plan_minimo !== actual.referidor_plan_minimo) cambios.referidor_plan_minimo = v.referidor_plan_minimo;
  const recompensas: NonNullable<ReferidosProgramaIn["recompensas"]> = {};
  for (const plan of PLANES_CON_RECOMPENSA) {
    const nuevo = v.recompensas[plan];
    const previo = actual.recompensas[plan];
    const dif: { referidor?: number; referido?: number } = {};
    if (nuevo.referidor !== (previo?.referidor ?? 0)) dif.referidor = nuevo.referidor;
    if (nuevo.referido !== (previo?.referido ?? 0)) dif.referido = nuevo.referido;
    if (Object.keys(dif).length) recompensas[plan] = dif;
  }
  if (Object.keys(recompensas).length) cambios.recompensas = recompensas;
  if (Object.keys(cambios).length === 0) return null;
  const motivo = v.motivo.trim();
  if (motivo) cambios.motivo = motivo.slice(0, MOTIVO_MAX);
  return cambios;
}

/** Problemas que el panel puede ver antes de enviar (el servidor sigue siendo la autoridad). */
export function validarPrograma(v: ValoresDelPrograma, techo: number): string[] {
  const errores: string[] = [];
  if (v.proveedores.length === 0) errores.push("Elige al menos un medio de pago que califique.");
  for (const plan of PLANES_CON_RECOMPENSA) {
    for (const rol of ["referidor", "referido"] as const) {
      if (v.recompensas[plan][rol] > techo) errores.push(`El monto de ${plan} (${rol}) supera el techo de ${techo} créditos por abono.`);
    }
  }
  return errores;
}

export type ErrorDelBff = { error?: string; code?: string; fields?: Record<string, string> } | null;

/** Mensaje y si hay que recargar la vista (el estado real cambió) tras anular. */
export function mensajeDeAnulacion(status: number, json: ErrorDelBff): { mensaje: string; recargar: boolean } {
  if (status === 409 && json?.code === "ya_otorgado")
    return { mensaje: "Este referido ya recibió sus créditos: no se puede anular. Si hubo un error, se resuelve a mano.", recargar: true };
  if (status === 409) return { mensaje: json?.error || "El referido cambió de estado. Revisa la bandeja.", recargar: true };
  if (status === 404) return { mensaje: "Este referido ya no existe.", recargar: true };
  if (status === 403) return { mensaje: "Solo el equipo de plataforma puede anular referidos.", recargar: false };
  if (status === 400 || status === 422) return { mensaje: json?.fields?.motivo ?? json?.error ?? "Revisa el motivo.", recargar: false };
  return { mensaje: json?.error || "No se pudo anular el referido.", recargar: false };
}

export const MOTIVO_CODIGO_LABEL: Record<string, string> = {
  pago_revertido: "El pago se revirtió",
  anulado_por_master: "Anulado por el equipo",
  referido_suspendido: "El referido fue suspendido",
  referido_eliminado: "El referido fue eliminado",
  pago_no_vigente: "El pago dejó de estar vigente",
  referidor_sin_ciclo: "El referidor no tiene ciclo",
  sin_pago_en_vigencia: "No pagó a tiempo",
};

export function motivoLegible(codigo: string | null | undefined): string {
  if (!codigo) return "";
  return MOTIVO_CODIGO_LABEL[codigo] ?? `Regla antiabuso: ${codigo.replace(/_/g, " ")}`;
}

// Las vías que escribe agent-core (`referrals.via`): asistente, revision, landing y manual. `automatica` y `panel` son
// nombres anteriores y se conservan por si quedan filas con ellos.
export const VIA_LABEL: Record<string, string> = {
  asistente: "Por el chat con el asistente",
  revision: "Alta aprobada en revisión",
  landing: "Formulario de la landing",
  manual: "Alta manual",
  automatica: "Alta automática",
  panel: "Alta manual",
};
export const viaLegible = (via: string) => VIA_LABEL[via] ?? via;

export type FiltrosDeBandeja = { estado?: string; tenant_id?: string; cursor?: string };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const esUuid = (v: string | undefined): v is string => !!v && UUID.test(v);

export function consultaDeBandeja(sp: FiltrosDeBandeja): string {
  const q = new URLSearchParams({ limit: String(LIMITE_DE_LA_BANDEJA) });
  const estado = estadoValido(sp.estado);
  if (estado) q.set("estado", estado);
  if (esUuid(sp.tenant_id)) q.set("tenant_id", sp.tenant_id);
  if (sp.cursor && sp.cursor.length <= 200) q.set("cursor", sp.cursor);
  return `?${q.toString()}`;
}

export function enlaceDeBandeja(sp: FiltrosDeBandeja, cambios: Partial<Record<keyof FiltrosDeBandeja, string | undefined>> = {}): string {
  const siguiente = { ...sp, ...cambios };
  if (("estado" in cambios || "tenant_id" in cambios) && !("cursor" in cambios)) delete siguiente.cursor;
  const q = new URLSearchParams();
  const estado = estadoValido(siguiente.estado);
  if (estado) q.set("estado", estado);
  if (esUuid(siguiente.tenant_id)) q.set("tenant_id", siguiente.tenant_id);
  if (siguiente.cursor) q.set("cursor", siguiente.cursor);
  const qs = q.toString();
  return qs ? `/plataforma/referidos?${qs}` : "/plataforma/referidos";
}

export const puedeAnular = (f: Pick<ReferidoFila, "estado" | "puede_anular">) => f.puede_anular === true && (f.estado === "atribuido" || f.estado === "en_espera");
export { ESTADOS_DE_REFERIDO };
