/**
 * Consumo y plan en palabras (rediseño B, planes v3 de D-79): el crédito como «te quedan 9.588 para
 * 9 días», los topes estructurales con lo que pasa al llegar, los planes comparables y los pagos por mes. Lógica pura: la página solo
 * pinta lo que devuelve.
 */

import type { PlanResponse } from "@/lib/api/types";
import { formatCop, formatNumber } from "@/lib/format";
import { CONCEPTOS_DE_CREDITO, METRICAS_DEL_PLAN } from "@/lib/plan-limite";
import { joinList, localized, t } from "@/lib/i18n";

export type TonoConsumo = "neutral" | "info" | "success" | "warning" | "danger";
export type Etiqueta = { label: string; tono: TonoConsumo };

type Credito = NonNullable<PlanResponse["credit"]>;
type Uso = PlanResponse["usage"][number];
type Plan = PlanResponse["plans"][number];
type Pago = PlanResponse["payments"][number];
type Resumen = NonNullable<PlanResponse["overview"]>;

/** Lo que vale un crédito, en pesos (SPEC-03). */
export const PESOS_POR_CREDITO = 10;

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const MESES_CORTOS = ["ene.", "feb.", "mar.", "abr.", "may.", "jun.", "jul.", "ago.", "sept.", "oct.", "nov.", "dic."];

const entero = (n: number) => formatNumber(Math.round(n));

/** Cierra la frase con punto, sin duplicarlo cuando termina en una abreviatura («nov.»). */
const conPunto = (frase: string) => (frase.endsWith(".") ? frase : `${frase}.`);

/** «19 de nov.» (con el año si no es el de `ahora`). */
export function diaCorto(valor: string | Date | null | undefined, ahora: Date = new Date()): string {
  if (!valor) return "";
  const d = new Date(valor);
  if (Number.isNaN(d.getTime())) return "";
  const base = t("{MESES_CORTOS} {date}", { date: d.getDate(), MESES_CORTOS: MESES_CORTOS[d.getMonth()] });
  return d.getFullYear() === ahora.getFullYear() ? base : `${base} ${d.getFullYear()}`;
}

/** Días enteros que faltan hasta `fin` (0 si ya pasó). */
export function diasHasta(fin: string | null | undefined, ahora: Date = new Date()): number | null {
  if (!fin) return null;
  const ms = new Date(fin).getTime() - ahora.getTime();
  return Number.isNaN(ms) ? null : Math.max(0, Math.ceil(ms / 86_400_000));
}

export type CreditoEnPalabras = {
  /** «Te quedan 9.588 créditos». */
  titulo: string;
  /** «unos $ 95.880 · para 9 días · usaste 50.413 de 60.000». */
  detalle: string;
  porcentaje: number;
  tono: TonoConsumo;
  /** Aviso con el ritmo de consumo, desde el 80 %. */
  aviso: { titulo: string; texto: string; tono: "warning" | "danger" } | null;
};

/**
 * El crédito del mes en palabras (CYP-02): lo que queda en créditos y en pesos, para cuánto tiempo y,
 * desde el 80 %, a qué ritmo se acaba. Sin medición, lo dice en vez de inventar.
 */
export function creditoEnPalabras(credito: Credito | null | undefined, ahora: Date = new Date()): CreditoEnPalabras | null {
  if (!credito) return null;
  if (credito.used == null || credito.percent == null) {
    return {
      titulo: t("{entero} credits per month", { entero: entero(credito.limit) }),
      detalle: t("Usage metering is coming soon. 1 credit = $10."),
      porcentaje: 0,
      tono: "neutral",
      aviso: null,
    };
  }
  // Con el saldo desglosado (HU-BILL-22) la cuenta es sobre el saldo total del ciclo (mes + acumulado +
  // recargas) y `balance_percent`; sin él, sobre el crédito mensual como siempre.
  const saldo = credito.balance;
  const credit = {
    ...credito,
    used: credito.used,
    limit: saldo ? saldo.total : credito.limit,
    percent: saldo ? (credito.balance_percent ?? (saldo.total > 0 ? (credito.used * 100) / saldo.total : 100)) : credito.percent,
  };
  const quedan = Math.max(0, credit.limit - credit.used);
  const dias = diasHasta(credit.period_end, ahora);
  const porcentaje = Math.min(100, Math.max(0, credit.percent));
  const plazo = dias === null ? "" : dias === 0 ? ` · ${t("renews today")}` : (dias === 1 ? ` · ${t("for 1 day")}` : ` · ${t("for {dias} days", { dias })}`);
  const detalle = t("about {cop}{plazo} · you used {entero} of {entero2}", { cop: formatCop(quedan * PESOS_POR_CREDITO), plazo, entero: entero(credit.used), entero2: entero(credit.limit) });
  const renueva = credit.period_end ? ` ${t("Renews on {diaCorto}.", { diaCorto: diaCorto(credit.period_end, ahora) })}` : "";

  if (credit.percent >= 100) {
    return {
      titulo: saldo ? t("You used your entire credit balance") : t("You used all of this month's credit"),
      detalle: t("{entero} of {entero2} credits", { entero: entero(credit.used), entero2: entero(credit.limit) }),
      porcentaje,
      tono: "danger",
      aviso: {
        titulo: t("Your credit ran out"),
        texto: t("New conversations go to a person on your team; ongoing ones continue with a small reserve. Upgrade your plan to get more each month.{renueva}", { renueva }),
        tono: "danger",
      },
    };
  }
  let aviso: CreditoEnPalabras["aviso"] = null;
  if (credit.percent >= 80) {
    // Ritmo: lo usado desde el inicio del período, proyectado hasta el final.
    const inicio = credit.period_start ? new Date(credit.period_start).getTime() : NaN;
    const transcurridos = (ahora.getTime() - inicio) / 86_400_000;
    const porDia = transcurridos > 0.5 ? credit.used / transcurridos : NaN;
    const diasQueAlcanza = Number.isFinite(porDia) && porDia > 0 ? quedan / porDia : null;
    const alcanza = diasQueAlcanza === null || dias === null || diasQueAlcanza >= dias;
    const fecha = diasQueAlcanza === null ? "" : diaCorto(new Date(ahora.getTime() + diasQueAlcanza * 86_400_000), ahora);
    const hasta = credit.period_end ? `, ${t("and it renews on {diaCorto}", { diaCorto: diaCorto(credit.period_end, ahora) })}` : "";
    aviso = {
      titulo: dias !== null ? dias === 1 ? t("You're at {floor}% with 1 day left", { floor: Math.floor(credit.percent) }) : t("You're at {floor}% with {dias} days left", { floor: Math.floor(credit.percent), dias }) : t("You're at {floor}%", { floor: Math.floor(credit.percent) }),
      texto: alcanza
        ? `${t("At this pace, it will last.")}${renueva}`
        : t("{conPunto} If it runs out, conversations go to your team: consider upgrading your plan.", { conPunto: conPunto(`${t("At this pace, it lasts until {fecha}", { fecha })}${hasta}`) }),
      tono: "warning",
    };
  }
  return { titulo: t("You have {entero} credits left", { entero: entero(quedan) }), detalle, porcentaje, tono: credit.percent >= 80 ? "warning" : "info", aviso };
}

type Saldo = NonNullable<Credito["balance"]>;

export type ParteDelSaldo = {
  clave: "mes" | "acumulado" | "regalos" | "recargas";
  nombre: string;
  /** «usaste 3.000 de 12.000». */
  uso: string;
  /** «vence el 19 de dic.» (solo el acumulado). */
  nota: string | null;
};

/**
 * El saldo del ciclo desglosado (HU-BILL-22): el total con su equivalente en pesos y, por parte, lo
 * usado. El crédito del mes siempre va; el acumulado, los regalos y las recargas solo si hay algo.
 * Los regalos son las bonificaciones por reportes aprobados (ADR-0213): se gastan antes que las recargas.
 */
export function desgloseDelSaldo(
  saldo: Saldo | null | undefined,
  ahora: Date = new Date(),
): { total: string; partes: ParteDelSaldo[] } | null {
  if (!saldo) return null;
  const uso = (usado: number, total: number) => t("you used {entero} of {entero2}", { entero: entero(usado), entero2: entero(total) });
  const partes: ParteDelSaldo[] = [{ clave: "mes", nombre: t("This month's"), uso: uso(saldo.used_month ?? 0, saldo.month), nota: null }];
  const acumulado = saldo.accumulated ?? 0;
  if (acumulado > 0 || (saldo.used_accumulated ?? 0) > 0) {
    const vence = diaCorto(saldo.accumulated_expires_at, ahora);
    partes.push({ clave: "acumulado", nombre: t("Rolled over"), uso: uso(saldo.used_accumulated ?? 0, acumulado), nota: vence ? t("expires on {vence}", { vence }) : null });
  }
  const regalos = saldo.bonuses ?? 0;
  if (regalos > 0 || (saldo.used_bonuses ?? 0) > 0) {
    partes.push({ clave: "regalos", nombre: t("Gifts"), uso: uso(saldo.used_bonuses ?? 0, regalos), nota: null });
  }
  const recargas = saldo.top_ups ?? 0;
  if (recargas > 0 || (saldo.used_top_ups ?? 0) > 0) {
    partes.push({ clave: "recargas", nombre: t("Top-ups"), uso: uso(saldo.used_top_ups ?? 0, recargas), nota: null });
  }
  return { total: t("Total balance: {creditos} · {cop}", { creditos: creditos(saldo.total), cop: formatCop(Math.round(saldo.total) * PESOS_POR_CREDITO) }), partes };
}

type Recarga = PlanResponse["recargas"][number];

/** Un paquete de recarga en palabras: créditos, precio final y, si hay descuento, el de lista y «−15 %». */
export function recargaEnPalabras(paquete: Recarga): { creditos: string; precio: string; lista: string | null; descuento: string | null } {
  const conDescuento = paquete.descuento_pct > 0 && paquete.precio_lista_cop > paquete.precio_cop;
  return {
    creditos: creditos(paquete.creditos),
    precio: formatCop(paquete.precio_cop),
    lista: conDescuento ? formatCop(paquete.precio_lista_cop) : null,
    descuento: conDescuento ? `−${paquete.descuento_pct} %` : null,
  };
}

/** Comprar créditos escribe en la sección `plan` (mismo permiso que `POST /admin/plan/subscribe`). */
export function puedeComprarCreditos(me: { role?: string | null; permissions?: Record<string, string | null | undefined> | null } | null | undefined): boolean {
  if (!me) return false;
  return me.role === "master" || me.permissions?.plan === "write";
}

const ERROR_DE_RECARGA: Record<string, string> = localized(() => ({
  recarga_no_disponible: t("Top-ups are for businesses with an active paid plan. Choose or pay for a plan to top up."),
  unknown_package: t("That package is no longer available. Close and reopen the package list."),
  checkout_failed: t("We couldn't open the payment. Try again in a few minutes."),
}));

/**
 * El error al comprar créditos: el de «bajo el mínimo» trae el precio y el mínimo de la pasarela y se
 * muestra tal cual; los demás, en un texto propio.
 */
export function errorDeRecarga(code: string | null | undefined, mensaje: string | null | undefined): string {
  if (code === "recarga_bajo_minimo" && mensaje) return mensaje;
  return (code && ERROR_DE_RECARGA[code]) || t("We couldn't open the top-up payment. Try again.");
}

/** «3.200 créditos»; «1 crédito». */
export function creditos(n: number): string {
  const redondo = Math.round(n);
  return redondo === 1 ? t("{entero} credit", { entero: entero(redondo) }) : t("{entero} credits", { entero: entero(redondo) });
}

/**
 * Créditos del mes por id de agente (AGT-01, AGT-03): lo que cada agente gastó del crédito del plan.
 * Sin medición (`used` null) o sin desglose, vacío: la vista no muestra la cifra.
 */
export function creditosPorAgenteId(credit: Credito | null | undefined): Map<string, number> {
  if (credit?.used == null) return new Map();
  return new Map((credit.by_agent ?? []).flatMap((a) => (a.agent_id ? [[a.agent_id, a.used] as const] : [])));
}

export type Parte = { nombre: string; usado: number; porcentaje: number };

/** Partes de un total con su porcentaje, de mayor a menor, sin las que están en cero (CYP-03). */
function partes(entradas: { nombre: string; usado: number }[]): Parte[] {
  const total = entradas.reduce((s, e) => s + e.usado, 0);
  if (total <= 0) return [];
  return entradas
    .filter((e) => e.usado > 0)
    .sort((a, b) => b.usado - a.usado)
    .map((e) => ({ ...e, porcentaje: Math.round((e.usado / total) * 100) }));
}

/** En qué se usó el crédito: «Respuestas del asistente · 82 %». */
export function creditoPorConcepto(credit: Credito | null | undefined): Parte[] {
  return partes(Object.entries(credit?.by_concept ?? {}).map(([clave, usado]) => ({ nombre: CONCEPTOS_DE_CREDITO[clave] ?? t("Other uses"), usado })));
}

/** El crédito por agente; lo que no es de un agente se llama «Otros». */
export function creditoPorAgente(credit: Credito | null | undefined): (Parte & { agentId: string | null })[] {
  const lista = (credit?.by_agent ?? []).map((a) => ({ nombre: a.name ?? t("Others"), usado: a.used, agentId: a.agent_id ?? null }));
  const total = lista.reduce((s, e) => s + e.usado, 0);
  if (total <= 0) return [];
  return lista
    .filter((e) => e.usado > 0)
    .sort((a, b) => (a.agentId === null ? 1 : 0) - (b.agentId === null ? 1 : 0) || b.usado - a.usado)
    .map((e) => ({ ...e, porcentaje: Math.round((e.usado / total) * 100) }));
}


/** Cómo se llama cada tope, para leerlo como frase («2 de 6 conexiones»). */
const NOMBRE_DE_TOPE: Record<string, { titulo: string; plural: string; singular: string }> = localized(() => ({
  agentes: { titulo: t("Published agents"), plural: t("agents"), singular: t("agent") },
  colaboradores: { titulo: t("Team members"), plural: t("people"), singular: t("person") },
  clientes: { titulo: t("Customers"), plural: t("customers"), singular: t("customer") },
  conexiones: { titulo: t("Channel connections"), plural: t("connections"), singular: t("connection") },
  correos: { titulo: t("Connected email accounts"), plural: t("emails"), singular: t("email") },
  // Topes del pack de conocimiento (ADR-0145): salen en el catálogo, no en el consumo.
  documentos: { titulo: t("Documents"), plural: t("documents"), singular: t("document") },
  conocimiento_mb: { titulo: t("Document storage"), plural: t("MB for documents"), singular: t("MB for documents") },
}));

/** Al llegar a este porcentaje, el tope avisa. */
export const AVISO_DE_TOPE = 90;

export type TopeEnPalabras = {
  clave: string;
  titulo: string;
  /** «2 de 6», «1.240, sin límite» o «No incluido». */
  uso: string;
  porcentaje: number | null;
  /** Lo que pasa: «No puedes publicar otro agente», «Quedan 4». */
  nota: string;
  tono: TonoConsumo;
  /** Al tope o cerca: conviene ofrecer «Mejorar mi plan». */
  mejorar: boolean;
};

/** Qué no se puede hacer al llegar al tope (CYP-04). */
const AL_TOPE: Record<string, string> = localized(() => ({
  agentes: t("You can't publish another agent"),
  colaboradores: t("You can't invite anyone else"),
  clientes: t("No new customers can come in"),
  conexiones: t("You can't add another connection"),
  correos: t("You can't connect another email"),
}));

/** Un tope del plan en palabras: cuánto lleva, cuánto queda y qué pasa al llegar (CYP-04). */
export function topeEnPalabras(uso: Uso): TopeEnPalabras {
  const n = NOMBRE_DE_TOPE[uso.key] ?? { titulo: uso.label, plural: uso.unit, singular: uso.unit };
  if (uso.limit === null) {
    return { clave: uso.key, titulo: n.titulo, uso: t("{entero}, unlimited", { entero: entero(uso.used) }), porcentaje: null, nota: t("Your plan has no cap."), tono: "neutral", mejorar: false };
  }
  if (uso.limit === 0 && uso.used === 0) {
    // El plan no lo trae (Free no incluye correos): no es un tope lleno, es algo que se gana al mejorar.
    return { clave: uso.key, titulo: n.titulo, uso: t("Not included"), porcentaje: null, nota: t("Your plan doesn't include {plural}", { plural: n.plural }), tono: "neutral", mejorar: true };
  }
  const quedan = Math.max(0, uso.limit - uso.used);
  const porcentaje = uso.percent ?? (uso.limit > 0 ? (uso.used / uso.limit) * 100 : 100);
  const lleno = uso.exceeded || quedan === 0;
  const nota = lleno
    ? (AL_TOPE[uso.key] ?? t("You've reached your plan's limit"))
    : uso.key === "colaboradores"
      ? t("You can invite {entero} more", { entero: entero(quedan) })
      : (quedan === 1 ? t("{entero} {singular} left", { entero: entero(quedan), singular: quedan === 1 ? n.singular : n.plural }) : t("{entero} {singular} left||quedan", { entero: entero(quedan), singular: quedan === 1 ? n.singular : n.plural }));
  return {
    clave: uso.key,
    titulo: n.titulo,
    uso: t("{entero} of {entero2}", { entero: entero(uso.used), entero2: entero(uso.limit) }),
    porcentaje: Math.min(100, porcentaje),
    nota,
    tono: lleno ? "danger" : porcentaje >= AVISO_DE_TOPE ? "warning" : "info",
    mejorar: lleno || porcentaje >= AVISO_DE_TOPE,
  };
}

/**
 * «Lo que incluye tu plan»: los topes estructurales en el orden de `METRICAS_DEL_PLAN`. Cualquier otra
 * métrica que llegue (las de volumen de v1, si una API vieja las manda) no se pinta.
 */
export function topesEnPalabras(usage: readonly Uso[]): TopeEnPalabras[] {
  const orden = METRICAS_DEL_PLAN as readonly string[];
  return usage
    .filter((u) => orden.includes(u.key))
    .sort((a, b) => orden.indexOf(a.key) - orden.indexOf(b.key))
    .map(topeEnPalabras);
}

/** Estado del plan en palabras (CYP-01), con el pago pendiente por encima de todo. */
export function estadoDelPlan(resumen: Resumen | null | undefined, pagoPendiente: boolean): Etiqueta {
  if (!resumen?.has_plan) return { label: t("No plan"), tono: "neutral" };
  if (pagoPendiente && resumen.status !== "past_due") return { label: t("Payment pending"), tono: "warning" };
  switch (resumen.status) {
    case "active":
      return { label: t("Up to date"), tono: "success" };
    case "trialing":
      return { label: t("In trial"), tono: "info" };
    case "past_due":
      return { label: t("Payment overdue"), tono: "danger" };
    case "expired":
      return { label: t("Overdue"), tono: "danger" };
    case "canceled":
      return { label: t("Canceled||cancelado"), tono: "neutral" };
    default:
      return resumen.operational ? { label: t("Active||activo"), tono: "success" } : { label: t("Stopped"), tono: "danger" };
  }
}

/** Un tope del catálogo, como se lee en un plan: «3 agentes», «Personas sin límite», «Sin correos». */
export function limiteEnPalabras(clave: string, valor: number | null): string {
  const n = NOMBRE_DE_TOPE[clave];
  const plural = n?.plural ?? clave.replace(/_/g, " ");
  if (valor === null) return t("Unlimited {toUpperCase}{plural}", { toUpperCase: plural.charAt(0).toUpperCase(), plural: plural.slice(1) });
  if (valor === 0) return t("No {plural}", { plural });
  return `${formatNumber(valor)} ${valor === 1 ? (n?.singular ?? plural) : plural}`;
}

/** El plan que se destaca en el cajón (D-79: Premium es el aspiracional). */
export const PLAN_MAS_ELEGIDO = "premium";

const CANAL_EN_PALABRAS: Record<string, string> = localized(() => ({
  whatsapp: "WhatsApp",
  web: t("web chat"),
  telegram: "Telegram",
  instagram: "Instagram",
  messenger: "Messenger",
  email: t("email"),
}));

/** «WhatsApp, chat web y Telegram». */
function lista(items: string[]): string {
  if (items.length <= 1) return items.join("");
  return joinList(items);
}

const SOPORTE: Record<string, string> = localized(() => ({
  comunidad: t("Community support"),
  email: t("Email support"),
  prioritario: t("Priority support"),
  dedicado: t("Dedicated support"),
}));

const CAMPANAS: Record<string, string> = localized(() => ({
  recordatorios: t("Reminders to your customers"),
  completas: t("Campaigns to your customers"),
}));

function historial(dias: unknown): string | null {
  if (dias === null) return t("Unlimited history");
  if (typeof dias !== "number" || dias <= 0) return null;
  if (dias % 365 === 0) return dias === 365 ? t("1 year of history") : t("{dias} years of history", { dias: dias / 365 });
  return t("{number} days of history", { number: formatNumber(dias) });
}

/**
 * Un beneficio del plan v3 (`features`, ADR-0208 §9) en palabras simples, o `null` si no suma nada
 * (`0`, `false`, `"ninguna"`, el nivel de IA estándar). `undefined` si la clave no es del catálogo v3.
 */
function beneficio(clave: string, valor: unknown): string | null | undefined {
  switch (clave) {
    case "canales": {
      const canales = Array.isArray(valor) ? valor.map((c) => CANAL_EN_PALABRAS[String(c)] ?? String(c)) : [];
      return canales.length ? t("Replies on {lista}", { lista: lista(canales) }) : null;
    }
    case "nivel_ia":
      return valor === "avanzado" ? t("Advanced AI for your agents") : null;
    case "byok":
      return valor === true ? t("Connect your own AI account") : null;
    case "acumulable_meses":
      if (typeof valor !== "number" || valor <= 0) return null;
      return valor === 1 ? t("Unused credit rolls over to the next month") : t("Unused credit is kept for up to {valor} months", { valor });
    case "descuento_recarga":
      // `null`: el plan no compra recargas; `0`: compra sin descuento («Comprar créditos», HU-BILL-23).
      if (typeof valor !== "number" || valor < 0) return null;
      return valor === 0 ? t("You can buy extra credits") : t("{valor}% off when you buy credits", { valor });
    case "marca_propia":
      return valor === true ? t("Your brand, without SolversHub's") : null;
    case "exportar":
      return valor === true ? t("Download your history as CSV") : null;
    case "historial_dias":
      return historial(valor);
    case "campanas":
      return typeof valor === "string" ? (CAMPANAS[valor] ?? null) : null;
    case "soporte":
      return typeof valor === "string" ? (SOPORTE[valor] ?? valor) : null;
    default:
      return undefined;
  }
}

/** Orden de los beneficios en la tarjeta del plan. */
const ORDEN_DE_BENEFICIOS = ["canales", "nivel_ia", "acumulable_meses", "descuento_recarga", "marca_propia", "historial_dias", "exportar", "campanas", "byok", "soporte"];

const FUNCION: Record<string, string> = localized(() => ({
  reportes: t("Reports"),
  multi_negocio: t("Multiple businesses"),
  api: t("API access"),
  marca_blanca: t("No SolversHub branding"),
}));

/**
 * Los beneficios de un plan en palabras: los del catálogo v3 con su regla por valor y, para una clave
 * que no conoce, el texto si lo trae o el nombre de la clave.
 */
export function funcionesEnPalabras(features: Record<string, unknown>): string[] {
  const peso = (k: string) => (ORDEN_DE_BENEFICIOS.includes(k) ? ORDEN_DE_BENEFICIOS.indexOf(k) : ORDEN_DE_BENEFICIOS.length);
  return Object.entries(features)
    .sort(([a], [b]) => peso(a) - peso(b))
    .flatMap(([clave, v]) => {
      const conocido = beneficio(clave, v);
      if (conocido !== undefined) return conocido ? [conocido] : [];
      if (!v) return [];
      return [typeof v === "string" ? v : (FUNCION[clave] ?? `${clave.charAt(0).toUpperCase()}${clave.slice(1).replace(/_/g, " ")}`)];
    });
}

export type AccionDePlan = { tipo: "actual" | "mejorar" | "cambiar" | "gratis"; label: string };

/** El botón de cada plan (CYP-05): «Mejorar a Empresa» si cuesta más que el actual, si no «Cambiar a…». */
export function accionDePlan(plan: Plan, actual: Plan | undefined): AccionDePlan {
  if (plan.current) return { tipo: "actual", label: t("Your current plan") };
  if (plan.is_free) return { tipo: "gratis", label: t("To get started") };
  if (!actual || plan.price_cop > actual.price_cop) return { tipo: "mejorar", label: t("Upgrade to {name}", { name: plan.name }) };
  return { tipo: "cambiar", label: t("Switch to {name}", { name: plan.name }) };
}

/** «Noviembre 2026» a partir de «2026-11» (o de la fecha del pago). */
export function mesDelPago(pago: Pick<Pago, "periodo" | "created_at">): string {
  const m = pago.periodo ? /^(\d{4})-(\d{2})/.exec(pago.periodo) : null;
  const fecha = m ? new Date(Number(m[1]), Number(m[2]) - 1, 1) : new Date(pago.created_at);
  if (Number.isNaN(fecha.getTime())) return t("Payment");
  const mes = MESES[fecha.getMonth()];
  return `${mes.charAt(0).toUpperCase()}${mes.slice(1)} ${fecha.getFullYear()}`;
}

const CANAL: Record<string, string> = localized(() => ({
  asistente: t("Through the SolversHub assistant"),
  wompi: t("Through the panel"),
  plataforma: t("Automatic charge"),
}));

export function canalDelPago(proveedor: string | null | undefined): string {
  return (proveedor && CANAL[proveedor]) || t("Payment recorded");
}

/** Estado de un pago en palabras (CYP-06), con qué hacer si no pasó. */
export function estadoDelPago(estado: string): Etiqueta & { explicacion?: string } {
  switch (estado) {
    case "approved":
    case "aprobado":
    case "paid":
      return { label: t("Paid"), tono: "success" };
    case "pending":
    case "pendiente":
      return { label: t("Pending"), tono: "warning" };
    case "declined":
    case "rechazado":
      return { label: t("Rejected||rechazado"), tono: "danger", explicacion: t("The bank didn't approve it.") };
    case "failed":
      return { label: t("Not completed"), tono: "danger", explicacion: t("The payment didn't finish. You can try again.") };
    case "anulado":
      return { label: t("Voided"), tono: "neutral", explicacion: t("A plan change replaced it.") };
    default:
      return { label: t("In review"), tono: "neutral" };
  }
}

/** «Noviembre 2026 · Plan Basic» o, si es una recarga, «Noviembre 2026 · Recarga de 5.000 créditos». */
export function tituloDelPago(pago: Pick<Pago, "periodo" | "created_at" | "plan_id" | "concepto" | "creditos">, planes: readonly Pick<Plan, "id" | "name">[]): string {
  if (pago.concepto === "recarga") {
    return pago.creditos != null ? t("{mesDelPago} · Top-up of {creditos}", { mesDelPago: mesDelPago(pago), creditos: creditos(pago.creditos) }) : t("{mesDelPago} · Credit top-up", { mesDelPago: mesDelPago(pago) });
  }
  return t("{mesDelPago} · {nombreDelPlan} plan", { mesDelPago: mesDelPago(pago), nombreDelPlan: nombreDelPlan(pago.plan_id, planes) });
}

/** Nombre del plan de un pago a partir de su id: «Pro» en vez de «pro». */
export function nombreDelPlan(planId: string | null | undefined, planes: readonly Pick<Plan, "id" | "name">[]): string {
  if (!planId) return "Plan";
  return planes.find((p) => p.id === planId)?.name ?? `${planId.charAt(0).toUpperCase()}${planId.slice(1)}`;
}

/** «$ 129.000 al mes» (los planes de pago); «Sin costo» los demás (el plan ya se suele llamar «Gratis»). */
export function precioDelPlan(plan: Pick<Plan, "is_free" | "price_cop">): string {
  return plan.is_free ? t("Free of charge") : t("{cop} per month", { cop: formatCop(plan.price_cop) });
}
