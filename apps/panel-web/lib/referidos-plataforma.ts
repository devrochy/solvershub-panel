/**
 * Plataforma → Referidos (SPEC-55, ADR-0214, HU-REF-12): configuración, interruptor y bandeja del master.
 * El servidor valida todo (rangos, techo duro por abono, 409 `ya_otorgado`); aquí solo se arma el cuerpo mínimo
 * y se traducen los errores a mensajes accionables.
 */
import type { ReferidoFila, ReferidosProgramaIn, ReferidosProgramaOut } from "@/lib/api/types";
import { ESTADOS_DE_REFERIDO, estadoValido } from "@/lib/referidos";
import { localized, localizedList, t } from "@/lib/i18n";

export const PLANES_CON_RECOMPENSA = ["basic", "premium", "empresarial"] as const;
export const PROVEEDORES = localizedList(() => [
  { value: "wompi", label: t("Wompi (card or PSE payment)") },
  { value: "asistente", label: t("Assistant (charge via WhatsApp)") },
  { value: "plataforma", label: t("Platform (charge from the panel)") },
] as const);
export const PLANES_MINIMOS = localizedList(() => [
  { value: "free", label: t("Any (including Free)") },
  { value: "basic", label: t("Basic or higher") },
  { value: "premium", label: t("Premium or higher") },
  { value: "empresarial", label: t("Enterprise only") },
] as const);

export const LIMITE_DE_LA_BANDEJA = 25;
export const MOTIVO_MIN_ANULAR = 3;
export const MOTIVO_MAX = 300;

/** Campos enteros del programa, con su etiqueta y unidad. */
export const CAMPOS_ENTEROS = localizedList(() => [
  { clave: "espera_dias", etiqueta: t("Wait before credits are added"), unidad: t("days"), ayuda: t("Days between the referral's first payment and the credits being added."), min: 0 },
  { clave: "vigencia_atribucion_dias", etiqueta: t("Code validity"), unidad: t("days"), ayuda: t("How long a code registered by a prospect is valid before they sign up."), min: 1 },
  { clave: "vigencia_pago_dias", etiqueta: t("Deadline for the first payment"), unidad: t("days"), ayuda: t("Time the referral has to pay for their first plan."), min: 1 },
  { clave: "espera_sin_ciclo_max_dias", etiqueta: t("Maximum wait without a cycle"), unidad: t("days"), ayuda: t("Maximum wait if the referrer doesn't have an open usage cycle yet."), min: 1 },
  { clave: "tope_otorgados_mes_referidor", etiqueta: t("Paid referrals per referrer per month"), unidad: t("referrals"), ayuda: t("Beyond this number, the referral waits until the following month."), min: 0 },
  { clave: "tope_creditos_mes_referidor", etiqueta: t("Credits per referrer per month"), unidad: t("credits"), ayuda: t("Maximum credits a referrer can receive in a month."), min: 0 },
  { clave: "tope_creditos_mes_programa", etiqueta: t("Program credits per month"), unidad: t("credits"), ayuda: t("Overall cap on credits the program gives away in a month."), min: 0 },
] as const);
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
  if (v.proveedores.length === 0) errores.push(t("Choose at least one qualifying payment method."));
  for (const plan of PLANES_CON_RECOMPENSA) {
    for (const rol of ["referidor", "referido"] as const) {
      if (v.recompensas[plan][rol] > techo) errores.push(t("The amount for {plan} ({rol}) exceeds the ceiling of {techo} credits per grant.", { plan, rol, techo }));
    }
  }
  return errores;
}

export type ErrorDelBff = { error?: string; code?: string; fields?: Record<string, string> } | null;

/** Mensaje y si hay que recargar la vista (el estado real cambió) tras anular. */
export function mensajeDeAnulacion(status: number, json: ErrorDelBff): { mensaje: string; recargar: boolean } {
  if (status === 409 && json?.code === "ya_otorgado")
    return { mensaje: t("This referral already received its credits: it can't be voided. If there was a mistake, it's resolved by hand."), recargar: true };
  if (status === 409) return { mensaje: json?.error || t("The referral changed status. Check the inbox."), recargar: true };
  if (status === 404) return { mensaje: t("This referral no longer exists."), recargar: true };
  if (status === 403) return { mensaje: t("Only the platform team can void referrals."), recargar: false };
  if (status === 400 || status === 422) return { mensaje: json?.fields?.motivo ?? json?.error ?? t("Check the reason."), recargar: false };
  return { mensaje: json?.error || t("Couldn't void the referral."), recargar: false };
}

export const MOTIVO_CODIGO_LABEL: Record<string, string> = localized(() => ({
  pago_revertido: t("The payment was reversed"),
  anulado_por_master: t("Voided by the team"),
  referido_suspendido: t("The referral was suspended"),
  referido_eliminado: t("The referral was deleted"),
  pago_no_vigente: t("The payment is no longer valid"),
  referidor_sin_ciclo: t("The referrer has no cycle"),
  sin_pago_en_vigencia: t("Didn't pay in time"),
}));

export function motivoLegible(codigo: string | null | undefined): string {
  if (!codigo) return "";
  return MOTIVO_CODIGO_LABEL[codigo] ?? t("Anti-abuse rule: {replace}", { replace: codigo.replace(/_/g, " ") });
}

// Las vías que escribe agent-core (`referrals.via`): asistente, revision, landing y manual. `automatica` y `panel` son
// nombres anteriores y se conservan por si quedan filas con ellos.
export const VIA_LABEL: Record<string, string> = localized(() => ({
  asistente: t("Through the chat with the assistant"),
  revision: t("Sign-up approved on review"),
  landing: t("Landing page form"),
  manual: t("Manual sign-up"),
  automatica: t("Auto sign-up"),
  panel: t("Manual sign-up"),
}));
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
  return qs ? `/platform/referrals?${qs}` : "/platform/referrals";
}

export const puedeAnular = (f: Pick<ReferidoFila, "estado" | "puede_anular">) => f.puede_anular === true && (f.estado === "atribuido" || f.estado === "en_espera");
export { ESTADOS_DE_REFERIDO };
