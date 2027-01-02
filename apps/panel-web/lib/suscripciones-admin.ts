/**
 * Administración de suscripciones (SPEC-35, HU-SUB-08/19/20/16): filtros de las listas, etiquetas
 * y textos de las acciones. Lógica pura; el fetch vive en las páginas.
 *
 * Qué significa cada cifra (lo define el backend, ADR-0106):
 * - «Debe» = cobros de período pendientes (vencidos o por vencer); «en mora» = los ya vencidos.
 * - Pagos = cobros de la suscripción: `pendiente`, `pagado` o `anulado`.
 * - El MRR cuenta solo suscripciones activas de pago (trimestral ÷ 3, anual ÷ 12).
 */
import { pct as signoPct } from "@/lib/i18n";
import type { PagoConfirmadoOut, PlanOut, SuscripcionDetalle } from "@/lib/api/types";
import { formatDate, formatMoney } from "@/lib/format";
import { diaEnPalabras } from "@/lib/plataforma";
import { localeTag, localized, t as i18nT } from "@/lib/i18n";

export const RUTA = "/subscriptions";

// ----------------------------------------------------------------------------- filtros
export type FiltrosSuscripciones = {
  estado?: string;
  plan?: string;
  periodicidad?: string;
  con_mora?: string;
  q?: string;
  cliente_id?: string;
  page?: string;
};

export type FiltrosPagos = {
  estado?: string;
  tipo?: string;
  vencidos?: string;
  desde?: string;
  hasta?: string;
  q?: string;
  suscripcion_id?: string;
  /** `todos` = sin el «Por cobrar» de fábrica (SUS-12). */
  ver?: string;
  page?: string;
};

export type FiltrosClientesSuscripcion = {
  q?: string;
  con_mora?: string;
  incluir_canceladas?: string;
  page?: string;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FECHA = /^\d{4}-\d{2}-\d{2}$/;

function texto(qs: URLSearchParams, clave: string, valor: string | undefined) {
  const limpio = valor?.trim();
  if (limpio) qs.set(clave, limpio);
}

function opcion(qs: URLSearchParams, clave: string, valor: string | undefined, validos: readonly string[]) {
  if (valor && validos.includes(valor)) qs.set(clave, valor);
}

function verdadero(valor: string | undefined): boolean {
  return valor === "1" || valor === "true";
}

function pagina(qs: URLSearchParams, valor: string | undefined) {
  if (valor && /^[1-9]\d{0,5}$/.test(valor)) qs.set("page", valor);
}

export const ESTADOS_SUSCRIPCION = ["pendiente_pago", "activa", "trialing", "pausada", "vencida", "cancelada"] as const;
export const ESTADOS_PAGO = ["pendiente", "pagado", "anulado"] as const;
export const TIPOS_PAGO = ["periodo", "cambio_plan", "inscripcion"] as const;
export const PERIODICIDADES = ["mensual", "trimestral", "anual"] as const;

/** Query de `GET /suscripciones`; lo que no es válido se descarta en vez de llegar a la API. */
export function consultaSuscripciones(sp: FiltrosSuscripciones): URLSearchParams {
  const qs = new URLSearchParams();
  opcion(qs, "estado", sp.estado, ESTADOS_SUSCRIPCION);
  if (sp.plan && UUID.test(sp.plan)) qs.set("plan_id", sp.plan);
  opcion(qs, "periodicidad", sp.periodicidad, PERIODICIDADES);
  if (verdadero(sp.con_mora)) qs.set("con_mora", "true");
  texto(qs, "q", sp.q);
  if (sp.cliente_id && UUID.test(sp.cliente_id)) qs.set("cliente_id", sp.cliente_id);
  pagina(qs, sp.page);
  return qs;
}

export type VistaDePagos = "por_cobrar" | "vencidos" | "pagados" | "todos";

/**
 * Qué muestra Pagos (SUS-12). Sin filtros empieza por lo que hay que cobrar (pendientes);
 * `?ver=todos` lo quita y un cobro de una suscripción (`suscripcion_id`) se ve completo.
 */
export function vistaDePagos(sp: FiltrosPagos): VistaDePagos {
  if (verdadero(sp.vencidos)) return "vencidos";
  if (sp.estado === "pagado") return "pagados";
  if (sp.estado === "pendiente") return "por_cobrar";
  if (sp.ver === "todos" || sp.estado || sp.suscripcion_id) return "todos";
  return "por_cobrar";
}

/** Query de `GET /cargos` (los pagos). */
export function consultaPagos(sp: FiltrosPagos): URLSearchParams {
  const qs = new URLSearchParams();
  if (vistaDePagos(sp) === "por_cobrar") qs.set("estado", "pendiente");
  else opcion(qs, "estado", sp.estado, ESTADOS_PAGO);
  opcion(qs, "tipo", sp.tipo, TIPOS_PAGO);
  if (verdadero(sp.vencidos)) qs.set("vencidos", "true");
  if (sp.desde && FECHA.test(sp.desde)) qs.set("desde", sp.desde);
  if (sp.hasta && FECHA.test(sp.hasta)) qs.set("hasta", sp.hasta);
  texto(qs, "q", sp.q);
  if (sp.suscripcion_id && UUID.test(sp.suscripcion_id)) qs.set("suscripcion_id", sp.suscripcion_id);
  pagina(qs, sp.page);
  return qs;
}

/** Query de `GET /clientes`. */
export function consultaClientesSuscripcion(sp: FiltrosClientesSuscripcion): URLSearchParams {
  const qs = new URLSearchParams();
  texto(qs, "q", sp.q);
  if (verdadero(sp.con_mora)) qs.set("con_mora", "true");
  if (verdadero(sp.incluir_canceladas)) qs.set("incluir_canceladas", "true");
  pagina(qs, sp.page);
  return qs;
}

/** `?a=1&b=2` o "" según haya filtros: para armar enlaces que conservan la búsqueda. */
export function conQuery(qs: URLSearchParams): string {
  return qs.size ? `?${qs.toString()}` : "";
}

/** Enlace a la página `destino` con los filtros de `qs` y la página pedida. */
export function enlaceDePagina(destino: string, qs: URLSearchParams, pagina: number): string {
  const siguiente = new URLSearchParams(qs);
  siguiente.set("page", String(pagina));
  return `${destino}?${siguiente.toString()}`;
}

// ----------------------------------------------------------------------------- etiquetas
export const PERIODICIDAD_LABEL: Record<string, string> = localized(() => ({
  mensual: i18nT("Monthly"),
  trimestral: i18nT("Quarterly"),
  anual: i18nT("Yearly"),
}));

export function periodicidadLabel(valor: string): string {
  return PERIODICIDAD_LABEL[valor] ?? valor;
}

export const MOTIVO_PAUSA_LABEL: Record<string, string> = localized(() => ({
  mora: i18nT("Paused: past due"),
  cliente: i18nT("Paused by the business"),
}));

export const TIPO_PAGO_LABEL: Record<string, string> = localized(() => ({
  periodo: i18nT("Period"),
  cambio_plan: i18nT("Plan change"),
  inscripcion: i18nT("Enrollment"),
}));

export function tipoDePagoLabel(valor: string): string {
  return TIPO_PAGO_LABEL[valor] ?? valor;
}

export const HISTORIAL_LABEL: Record<string, string> = localized(() => ({
  subs_pausada: i18nT("Paused"),
  subs_reanudada: i18nT("Resumed"),
  subs_cancelada: i18nT("Canceled"),
  subs_pausada_por_mora: i18nT("Paused: past due"),
  subs_link_reenviado: i18nT("Payment link resent"),
}));

export function historialLabel(accion: string): string {
  return HISTORIAL_LABEL[accion] ?? accion;
}

/** «Hoy» / «hace 3 días» no aplica a mora: «1 día de mora», «12 días de mora» o «Sin mora». */
export function textoDeMora(dias: number | null | undefined): string {
  if (dias == null) return i18nT("Not past due");
  if (dias <= 0) return i18nT("Due today");
  return dias === 1 ? i18nT("1 day past due") : i18nT("{dias} days past due", { dias });
}

/** Quien actúa sale de la auditoría como `admin:correo`; en pantalla solo el correo. */
export function actorVisible(actor: string): string {
  if (actor.startsWith("admin:")) return actor.slice("admin:".length);
  if (actor.startsWith("plugin:")) return i18nT("Automatic");
  return actor;
}

/** Nombre a mostrar de un cliente de la suscripción (el core no guarda correo). */
export function nombreDelCliente(c: { nombre?: string | null; telefono?: string | null }): string {
  return c.nombre?.trim() || c.telefono?.trim() || i18nT("Unnamed customer");
}

/** Variación porcentual frente al período anterior; null si no hay base para comparar. */
export function variacion(actual: number, anterior: number): number | null {
  if (!anterior) return null;
  return ((actual - anterior) / anterior) * 100;
}

/** Fracción 0–1 como porcentaje legible («16,7 %»); "—" si no hay dato. */
export function porcentaje(valor: number | null | undefined): string {
  if (valor == null) return "—";
  return `${(valor * 100).toLocaleString(localeTag(), { maximumFractionDigits: 1 })}${signoPct()}`;
}

// ----------------------------------------------------------------------------- acciones
export type AccionSuscripcion = "pausar" | "reanudar" | "cancelar";

export const ACCION_LABEL: Record<AccionSuscripcion, string> = localized(() => ({
  pausar: i18nT("Pause"),
  reanudar: i18nT("Resume"),
  cancelar: i18nT("Cancel"),
}));

type Confirmacion = { title: string; description: string; confirmLabel: string; destructive: boolean };

/** Texto de confirmación: dice qué pasa con los cobros y con el cliente (constitución §1.3). */
export function confirmacionDeAccion(
  accion: AccionSuscripcion,
  s: Pick<SuscripcionDetalle, "plan" | "cliente">,
): Confirmacion {
  const quien = nombreDelCliente(s.cliente);
  const que = i18nT("“{plan}” for {quien}", { plan: s.plan, quien });
  switch (accion) {
    case "pausar":
      return {
        title: i18nT("Pause {que}?", { que }),
        description:
          i18nT("No new charges are generated and no reminders are sent. Charges already pending stay open and their link keeps working. You can resume it whenever you want."),
        confirmLabel: i18nT("Pause subscription"),
        destructive: false,
      };
    case "reanudar":
      return {
        title: i18nT("Resume {que}?", { que }),
        description:
          i18nT("It becomes active again and the next charge is calculated from today. If it had pending charges, their reminders resume."),
        confirmLabel: i18nT("Resume subscription"),
        destructive: false,
      };
    case "cancelar":
      return {
        title: i18nT("Cancel {que}?", { que }),
        description:
          i18nT("The subscription ends: no more charges or reminders are generated, and it can't be resumed. If the customer wants to come back, you have to create a new subscription. Pending charges aren't deleted."),
        confirmLabel: i18nT("Cancel subscription"),
        destructive: true,
      };
  }
}

/** Texto de confirmación del reenvío del link de un cobro pendiente. */
export function confirmacionDeReenvio(
  cargo: { periodo: string; monto: number; moneda?: string | null },
  cliente: string,
): Pick<Confirmacion, "title" | "description" | "confirmLabel"> {
  return {
    title: i18nT("Resend the payment link to {cliente}?", { cliente }),
    description:
      i18nT("We'll send them the {mesLegible} charge link for {money} on WhatsApp. If they don't have a WhatsApp conversation, nothing is sent and you can copy the link.", { mesLegible: mesLegible(cargo.periodo), money: formatMoney(cargo.monto, cargo.moneda ?? "COP") }),
    confirmLabel: i18nT("Resend link"),
  };
}

/** Texto del diálogo para registrar la transferencia de un cobro (HU-SUB-26). */
export function descripcionDeRegistroDePago(
  cargo: { periodo: string; monto: number; moneda?: string | null },
  cliente: string,
): string {
  return (
    i18nT("Mark {cliente}'s {mesLegible} charge of {money} as paid. The customer stops getting reminders and, if their subscription was paused for nonpayment, it's reactivated. Check first that the money arrived: the system doesn't verify it.", { mesLegible: mesLegible(cargo.periodo), cliente, money: formatMoney(cargo.monto, cargo.moneda ?? "COP") })
  );
}

/** Resultado de registrar el pago en palabras del negocio. */
export function mensajeDePagoRegistrado(r: { estado: string; suscripcion_estado: string }): string {
  if (r.estado === "ya_registrado") return i18nT("This payment was already recorded with that reference.");
  return r.suscripcion_estado === "activa"
    ? i18nT("Payment recorded. The subscription is active.")
    : i18nT("Payment recorded.");
}

/** Resultado del reenvío en palabras del negocio. */
export function mensajeDeReenvio(r: { enviado: boolean; motivo?: string | null }): string {
  if (r.enviado) return i18nT("Done: the link went out on WhatsApp.");
  if (r.motivo === "sin_conversacion_whatsapp") {
    return i18nT("The customer has no WhatsApp conversation: copy the link and send it another way.");
  }
  return i18nT("Couldn't send the link.");
}

// ----------------------------------------------------------------------------- permisos y planes
/** Pausar, reanudar, cancelar y reenviar links: solo con acceso de escritura a la sección. */
export function puedeAdministrar(
  me: { role?: string | null; permissions?: Record<string, string | null> | null } | null | undefined,
): boolean {
  if (!me) return false;
  return me.role === "master" || me.role === "tester" || me.permissions?.["pack_subscriptions:suscripciones"] === "write";
}

export type OpcionDePlan = { value: string; label: string };

/** Opciones del filtro «Plan» desde `GET /planes`; los apagados se rotulan porque aún pueden tener inscritos. */
export function opcionesDePlanes(planes: Pick<PlanOut, "id" | "nombre" | "activo">[]): OpcionDePlan[] {
  return planes
    .map((p) => ({ value: p.id, label: p.activo ? p.nombre : i18nT("{nombre} (inactive)", { nombre: p.nombre }) }))
    .sort((a, b) => a.label.localeCompare(b.label, "es"));
}

/** Texto del diálogo para confirmar a mano el pago de una inscripción (HU-SUB-31). */
export function descripcionDeConfirmacionDePago(
  cargo: { monto: number; moneda?: string | null; tipo?: string | null },
  plan: string,
  cliente: string,
): string {
  const cambio = cargo.tipo === "cambio_plan";
  const que = cambio ? i18nT("the change to the “{plan}” plan", { plan }) : i18nT("the enrollment in the “{plan}” plan", { plan });
  const efecto = cambio ? i18nT("The plan change applies.") : i18nT("The subscription activates and its period begins.");
  return (
    i18nT("Confirm that {cliente} paid {que} for {money}. {efecto} Check first that the money arrived: the system doesn't verify it.", { cliente, que, money: formatMoney(cargo.monto, cargo.moneda ?? "COP"), efecto })
  );
}

/** Resultado de confirmar el pago en palabras del negocio. */
export function mensajeDePagoConfirmado(r: Pick<PagoConfirmadoOut, "estado" | "suscripcion_estado">): string {
  if (r.estado === "ya_confirmado") return i18nT("This payment was already confirmed with that reference.");
  return r.suscripcion_estado === "activa" || r.suscripcion_estado === "trialing"
    ? i18nT("Payment confirmed. The subscription is active.")
    : i18nT("Payment confirmed.");
}

/** Monto del cargo de inscripción pendiente de cada suscripción, para mostrarlo en la lista. */
export function montosDeInscripcion(
  cargos: { suscripcion_id: string; monto: number; tipo: string; estado: string }[],
): Map<string, number> {
  const montos = new Map<string, number>();
  for (const c of cargos) {
    if (c.tipo === "inscripcion" && c.estado === "pendiente") montos.set(c.suscripcion_id, c.monto);
  }
  return montos;
}

// ----------------------------------------------------------------------------- avisos al cliente
export const AVISO_LABEL: Record<string, string> = localized(() => ({
  "subscription.charge_created": i18nT("Charge notice with its link"),
  "subscription.charge_reminder": i18nT("Payment reminder"),
  "subscription.past_due": i18nT("Overdue subscription"),
  "subscription.paused": i18nT("Nonpayment pause notice"),
  "subscription.trial_ending": i18nT("End of trial"),
}));

export function avisoLabel(evento: string): string {
  return AVISO_LABEL[evento] ?? evento;
}

const MENSAJE_LABEL: Record<string, string> = localized(() => ({
  queued: i18nT("Queued"),
  sent: i18nT("Sent"),
  delivered: i18nT("Delivered"),
  read: i18nT("Read"),
  failed: i18nT("Couldn't send"),
}));

/** Qué pasó con un aviso, en palabras: primero el mensaje, si ya salió; si no, el evento. */
export function resultadoDelAviso(a: {
  estado_evento: string;
  mensaje_estado?: string | null;
  mensaje_error?: string | null;
}): string {
  if (a.mensaje_error === "sin_plantilla") return i18nT("Not sent: an approved template is missing");
  if (a.mensaje_estado) return MENSAJE_LABEL[a.mensaje_estado] ?? a.mensaje_estado;
  if (a.estado_evento === "fallido") return i18nT("Couldn't send");
  if (a.estado_evento === "entregado") return i18nT("Processed");
  return i18nT("Pending send");
}

// ----------------------------------------------------------------------------- resumen
/** «2026-10» → «octubre de 2026» (la cohorte del alta). */
export function mesLegible(cohorte: string): string {
  const m = /^(\d{4})-(\d{2})$/.exec(cohorte);
  if (!m) return cohorte;
  return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, 1)).toLocaleDateString(localeTag(), {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** Segunda línea del MRR: lo que se deja de cobrar por descuentos vigentes (el MRR no lo resta). */
export function textoDeDescuentoVigente(
  m: { mrr_descuento?: number | null; suscripciones_con_descuento?: number | null },
  moneda: string,
): string | null {
  const monto = m.mrr_descuento ?? 0;
  const n = m.suscripciones_con_descuento ?? 0;
  if (monto <= 0 || n <= 0) return null;
  return n === 1 ? i18nT("Current discount: −{money}/mo on 1 subscription.", { money: formatMoney(monto, moneda) }) : i18nT("Current discount: −{money}/mo on {n} subscriptions.", { money: formatMoney(monto, moneda), n });
}

/** Retención de una cohorte: las altas que siguen vigentes hoy (no canceladas). */
export function retencion(altas: number, vigentes: number): string {
  return altas > 0 ? porcentaje(vigentes / altas) : "—";
}

/** Aviso del downgrade programado para el próximo período (ADR-0111); null si no hay. */
export function cambioProgramadoTexto(
  cambio: Record<string, unknown> | null | undefined,
  moneda: string,
): string | null {
  if (!cambio) return null;
  const plan = (cambio.plan ?? {}) as { nombre?: unknown; precio?: unknown };
  const nombre = typeof plan.nombre === "string" && plan.nombre ? plan.nombre : i18nT("another plan");
  const precio = typeof plan.precio === "number" ? ` (${formatMoney(plan.precio, moneda)})` : "";
  const desde = typeof cambio.desde === "string" ? ` ${i18nT("from {date}", { date: formatDate(cambio.desde) })}` : "";
  return i18nT("Will switch to “{nombre}”{precio}{desde}, with no refund of what's already been paid.", { nombre, precio, desde });
}

/** Canal que pagó un cobro por fuera del link del pack (pago externo), o null. */
export function canalDePagoExterno(pago: Record<string, unknown> | null | undefined): string | null {
  const canal = pago?.canal;
  return typeof canal === "string" && canal ? canal : null;
}

// ----------------------------------------------------------------------------- en palabras (SUS)
/**
 * Un solo estado por suscripción (SUS-06): la pausa por mora no se repite como «Pausada · Pausada por
 * mora» y la inscripción sin pagar dice qué espera. Clave de `SUBSCRIPTION_SITUATION`.
 */
export function situacion(s: { estado: string; motivo_pausa?: string | null }): string {
  if (s.estado === "pausada" && s.motivo_pausa === "mora") return "pausada_mora";
  if (s.estado === "pausada" && s.motivo_pausa === "cliente") return "pausada_negocio";
  return s.estado;
}

/**
 * Lo que importa de una suscripción en una línea: lo que debe y desde cuándo; si no debe, qué sigue.
 * `esperaInscripcion` = el monto de la inscripción pendiente, cuando se conoce.
 */
export function lineaDeSuscripcion(
  s: {
    estado: string;
    deuda: number;
    en_mora: number;
    dias_mora?: number | null;
    proximo_cargo?: string | null;
    trial_termina?: string | null;
    valor_periodo: number;
    moneda: string;
  },
  esperaInscripcion?: number,
): string {
  if (s.estado === "pendiente_pago") return i18nT("Waiting for {money} to start", { money: formatMoney(esperaInscripcion ?? s.valor_periodo, s.moneda) });
  if (s.deuda > 0) {
    const debe = i18nT("Owes {money}", { money: formatMoney(s.deuda, s.moneda) });
    return s.en_mora > 0 ? `${debe} · ${textoDeMora(s.dias_mora)}` : debe;
  }
  if (s.estado === "trialing" && s.trial_termina) return i18nT("Trial ends on {diaEnPalabras}", { diaEnPalabras: diaEnPalabras(s.trial_termina) });
  if (s.proximo_cargo) return i18nT("Next charge on {diaEnPalabras}", { diaEnPalabras: diaEnPalabras(s.proximo_cargo) });
  return s.estado === "cancelada" ? i18nT("No longer charged") : i18nT("No pending charges");
}

/** Cómo se pagó un cobro, en palabras: «Pagó con Wompi», «Pagó en efectivo»; null si no se sabe. */
export function comoPago(pago: Record<string, unknown> | null | undefined): string | null {
  const canal = canalDePagoExterno(pago);
  if (!canal) return null;
  const nombres: Record<string, string> = {
    wompi: i18nT("Paid with Wompi"),
    transferencia: i18nT("Paid by bank transfer"),
    efectivo: i18nT("Paid in cash"),
    link: i18nT("Paid with the payment link"),
  };
  return nombres[canal.toLowerCase()] ?? i18nT("Paid via {canal}", { canal });
}

/** Los tramos de la mora en una línea (SUS-03): «2 cobros de 1 a 30 días · 1 cobro de más de 60 días». */
export function tramosEnUnaLinea(tramos: { etiqueta: string; cargos: number }[]): string {
  return tramos
    .filter((t) => t.cargos > 0)
    .map((t) => t.cargos === 1 ? i18nT("{cargos} charge for {charAt}{etiqueta}", { cargos: t.cargos, charAt: t.etiqueta.charAt(0).toLowerCase(), etiqueta: t.etiqueta.slice(1) }) : i18nT("{cargos} charges for {charAt}{etiqueta}", { cargos: t.cargos, charAt: t.etiqueta.charAt(0).toLowerCase(), etiqueta: t.etiqueta.slice(1) }))
    .join(" · ");
}

/** Retención por plan (SUS-04), sumando las cohortes: «Pro: 4 de 5 siguen». Los planes con más altas, primero. */
export function retencionPorPlan(cohortes: { plan: string; altas: number; vigentes: number }[]): string[] {
  const porPlan = new Map<string, { altas: number; vigentes: number }>();
  for (const c of cohortes) {
    const actual = porPlan.get(c.plan) ?? { altas: 0, vigentes: 0 };
    porPlan.set(c.plan, { altas: actual.altas + c.altas, vigentes: actual.vigentes + c.vigentes });
  }
  return [...porPlan.entries()]
    .filter(([, v]) => v.altas > 0)
    .sort((a, b) => b[1].altas - a[1].altas)
    .map(([plan, v]) => v.vigentes === 1 ? i18nT("{plan}: {vigentes} of {altas} remains", { plan, vigentes: v.vigentes, altas: v.altas }) : i18nT("{plan}: {vigentes} of {altas} remain", { plan, vigentes: v.vigentes, altas: v.altas }));
}

/** Código de un plan nuevo a partir de su nombre (SUS-10): «Pro anual» → «pro_anual». */
export function codigoDesdeNombre(nombre: string): string {
  return nombre
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 40);
}

/**
 * Qué pasa con una suscripción, en una frase (SUS-07): lo que debe y desde cuándo, o qué sigue.
 * `pausadaEl` = cuándo se pausó (del historial), si se sabe.
 */
/** Cierra una frase sin duplicar el punto de una abreviatura («23 de nov.»). */
function conPunto(texto: string): string {
  return texto.endsWith(".") ? texto : `${texto}.`;
}

export function fraseDeLaSuscripcion(
  s: Pick<
    SuscripcionDetalle,
    | "estado"
    | "motivo_pausa"
    | "deuda"
    | "cargos_pendientes"
    | "en_mora"
    | "dias_mora"
    | "proximo_cargo"
    | "trial_termina"
    | "fecha_cancelacion"
    | "moneda"
  >,
  pausadaEl?: string | null,
): string {
  const partes: string[] = [];
  if (s.estado === "pausada") {
    const cuando = pausadaEl ? ` ${i18nT("on {diaEnPalabras}", { diaEnPalabras: diaEnPalabras(pausadaEl) })}` : "";
    partes.push(s.motivo_pausa === "mora" ? i18nT("Paused{cuando} because of nonpayment.", { cuando }) : i18nT("You paused it{cuando}: it isn't charged while it stays that way.", { cuando }));
  }
  if (s.estado === "pendiente_pago") partes.push(i18nT("Starts when they pay the enrollment."));
  if (s.estado === "cancelada") {
    partes.push(s.fecha_cancelacion ? i18nT("Canceled on {conPunto} No longer charged.", { conPunto: conPunto(diaEnPalabras(s.fecha_cancelacion)) }) : i18nT("It's canceled. No longer charged."));
  }
  if (s.deuda > 0) {
    const cobros = s.cargos_pendientes === 1 ? i18nT("1 charge") : i18nT("{cargos_pendientes} charges", { cargos_pendientes: s.cargos_pendientes });
    const viejo =
      s.en_mora > 0 && s.dias_mora != null && s.dias_mora > 0
        ? (s.cargos_pendientes > 1 ? s.dias_mora === 1 ? `; ${i18nT("the oldest was due 1 day ago")}` : `; ${i18nT("the oldest was due {dias_mora} days ago", { dias_mora: s.dias_mora })}` : s.dias_mora === 1 ? `; ${i18nT("was due 1 day ago")}` : `; ${i18nT("was due {dias_mora} days ago", { dias_mora: s.dias_mora })}`)
        : "";
    partes.push(i18nT("Owes {money} from {cobros}{viejo}.", { money: formatMoney(s.deuda, s.moneda), cobros, viejo }));
  } else if (s.estado === "trialing" && s.trial_termina) {
    partes.push(i18nT("In trial until {conPunto}", { conPunto: conPunto(diaEnPalabras(s.trial_termina)) }));
  } else if (s.estado === "activa") {
    partes.push(s.proximo_cargo ? i18nT("Up to date. The next charge is on {conPunto}", { conPunto: conPunto(diaEnPalabras(s.proximo_cargo)) }) : i18nT("Up to date."));
  }
  return partes.join(" ") || i18nT("No pending charges.");
}
