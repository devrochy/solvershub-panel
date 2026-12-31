import type { Cron, CronEjecucion } from "@/lib/api/types";
import { ZONA_POR_DEFECTO } from "@/lib/fechas";
import type { ConfirmOptions } from "@/components/ui/confirm";
import { quoted, joinList, localeTag, localized, localizedList, t } from "@/lib/i18n";

/**
 * Gestión de crons de la plataforma (ADR-0183 de agent-core). Lógica pura: etiquetas, agrupación por
 * módulo, validación y descripción en español de la expresión, y los textos de confirmación.
 * Los horarios son de 5 campos y viajan en UTC; la pantalla los acompaña con la hora de Colombia.
 */

export type EstadoCron = Cron["estado"];
export type AccionCron = Cron["acciones"][number];
export type AccionDeBoton = Extract<AccionCron, "run" | "pause" | "resume">;

export const ESTADOS_CRON: EstadoCron[] = ["failing", "running", "ok", "paused", "never", "untracked"];

export const ESTADO_CRON_LABEL: Record<EstadoCron, string> = localized(() => ({
  ok: t("Up to date"),
  running: t("Running"),
  failing: t("Failing"),
  paused: t("Paused||pausado"),
  never: t("Never run"),
  untracked: t("No history"),
}));

export const ACCION_LABEL: Record<AccionCron, string> = localized(() => ({
  run: t("Run now"),
  pause: t("Pause"),
  resume: t("Resume"),
  schedule: t("Reschedule"),
  reset_schedule: t("Restore schedule"),
}));

/** Texto de un cron que no guarda sus ejecuciones exitosas (en vez de «nunca»). */
export const SIN_EXITOS = () => t("Successful runs of this cron aren't recorded; failures and manual runs are.");

const MOTIVO_DE_OMISION: Record<string, string> = localized(() => ({
  plugin_inactivo: t("The pack is turned off on the platform"),
  en_ejecucion: t("A run was already in progress"),
}));

export function motivoDeOmision(detail: string | null | undefined): string {
  if (!detail) return "—";
  return MOTIVO_DE_OMISION[detail] ?? detail;
}

export const DISPARADOR_LABEL: Record<CronEjecucion["trigger"], string> = localized(() => ({
  scheduled: t("Scheduled"),
  manual: "Manual",
}));

/** Solo el master gestiona crons: un tester actúa como master en otras herramientas pero aquí no (ADR-0183). */
export function puedeOperarCrons(me: { role?: string | null } | null | undefined): boolean {
  return me?.role === "master";
}

// ----------------------------------------------------------------------------- listado y filtros
export type FiltrosCrons = { module?: string; estado?: string; q?: string };

export function consultaCrons(sp: FiltrosCrons): string {
  const qs = new URLSearchParams();
  if (sp.module) qs.set("module", sp.module);
  if (sp.estado && (ESTADOS_CRON as string[]).includes(sp.estado)) qs.set("estado", sp.estado);
  if (sp.q?.trim()) qs.set("q", sp.q.trim());
  const texto = qs.toString();
  return texto ? `?${texto}` : "";
}

export type GrupoDeCrons = { module: string; crons: Cron[] };

/** Un grupo por módulo, en el orden de la API, y los módulos que ya no existen al final. Sin grupos vacíos. */
export function agruparPorModulo(crons: Cron[], modulos: string[]): GrupoDeCrons[] {
  const grupos: GrupoDeCrons[] = [];
  const vistos = new Set<string>();
  for (const modulo of [...modulos, ...crons.map((c) => c.module)]) {
    if (vistos.has(modulo)) continue;
    vistos.add(modulo);
    const delModulo = crons.filter((c) => c.module === modulo);
    if (delModulo.length > 0) grupos.push({ module: modulo, crons: delModulo });
  }
  return grupos;
}

/** Cuántos del grupo tienen fallo / están pausados, para el encabezado del módulo. */
export function resumenDeGrupo(crons: Cron[]): { conFallo: number; pausados: number } {
  return {
    conFallo: crons.filter((c) => c.estado === "failing").length,
    pausados: crons.filter((c) => c.paused).length,
  };
}

// ----------------------------------------------------------------------------- expresiones cron
const RANGOS: [string, number, number][] = localizedList(() => [
  ["minuto", 0, 59],
  ["hora", 0, 23],
  [t("day of the month"), 1, 31],
  ["mes", 1, 12],
  [t("day of the week"), 0, 7],
]);
const CAMPO = /^[0-9*/,-]+$/;
const ESPECIAL = /^\*\/(\d+)$/;

function valoresDeCampo(campo: string, min: number, max: number): number[] | null {
  const valores = new Set<number>();
  for (const parte of campo.split(",")) {
    if (parte === "") return null;
    const [rango, pasoTexto, ...resto] = parte.split("/");
    if (resto.length > 0) return null;
    const paso = pasoTexto === undefined ? 1 : Number(pasoTexto);
    if (!Number.isInteger(paso) || paso < 1) return null;
    let desde: number;
    let hasta: number;
    if (rango === "*") {
      [desde, hasta] = [min, max];
    } else if (/^\d+$/.test(rango)) {
      desde = hasta = Number(rango);
      if (pasoTexto !== undefined) hasta = max;
    } else if (/^\d+-\d+$/.test(rango)) {
      [desde, hasta] = rango.split("-").map(Number);
    } else {
      return null;
    }
    if (desde < min || hasta > max || desde > hasta) return null;
    for (let v = desde; v <= hasta; v += paso) valores.add(v);
  }
  return [...valores].sort((a, b) => a - b);
}

/** Normaliza los espacios. Devuelve el texto limpio de la expresión. */
export function normalizarCron(expresion: string): string {
  return expresion.trim().split(/\s+/).join(" ");
}

/**
 * Validación previa al envío (el servidor valida de nuevo y manda): 5 campos de cifras, `*`, `/`, `,` y `-`
 * dentro de su rango. Devuelve el mensaje de error o `null` si es válida.
 */
export function validarCron(expresion: string): string | null {
  const texto = normalizarCron(expresion);
  if (!texto) return t("Enter the schedule expression.");
  const campos = texto.split(" ");
  if (campos.length !== 5) return t("It must have 5 fields: minute, hour, day of month, month and day of week.");
  for (let i = 0; i < 5; i++) {
    const [nombre, min, max] = RANGOS[i];
    if (!CAMPO.test(campos[i]) || valoresDeCampo(campos[i], min, max) === null) {
      return t("The {nombre} field isn't valid ({min}–{max}; you can use *, /, , and -).", { nombre, min, max });
    }
  }
  return null;
}

const DOS = (n: number) => String(n).padStart(2, "0");
const HORA = (h: number, m: number) => `${DOS(h)}:${DOS(m)}`;

/** Etiqueta legible de la zona: «Colombia» para la del producto; si no, el nombre IANA. */
function etiquetaZona(timeZone: string): string {
  return timeZone === "America/Bogota" ? "Colombia" : timeZone;
}

/** Hora de pared de `h:m` UTC en la zona del negocio (ADR-0201). Usa la fecha de hoy para el desfase. */
function horaEnZona(h: number, m: number, timeZone: string): string {
  const hoy = new Date();
  const instante = new Date(Date.UTC(hoy.getUTCFullYear(), hoy.getUTCMonth(), hoy.getUTCDate(), h, m));
  return new Intl.DateTimeFormat(localeTag(), {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(instante);
}

/** En plural, como se dice en «los lunes»: lunes a viernes no cambian. */
const DIAS = localizedList(() => [t("Sundays"), t("Mondays"), t("Tuesdays"), t("Wednesdays"), t("Thursdays"), t("Fridays"), t("Saturdays")]);

function unir(partes: string[]): string {
  if (partes.length <= 1) return partes.join("");
  return joinList(partes);
}

function textoDeDias(valores: number[]): string {
  // 7 también es domingo en cron.
  const dias = [...new Set(valores.map((v) => v % 7))].sort((a, b) => a - b);
  if (dias.length === 7) return t("every day");
  if (dias.join() === "1,2,3,4,5") return t("Monday to Friday||de");
  if (dias.join() === "0,6") return t("on weekends");
  return t("on {unir}", { unir: unir(dias.map((d) => DIAS[d])) });
}

/**
 * Describe el horario en español y con las horas de Colombia: «Todos los días a las 13:00 UTC (08:00 en
 * Colombia)». Cubre los patrones que usan los crons; el resto se muestra tal cual, como «Personalizado».
 */
export function describirCron(
  expresion: string | null | undefined,
  intervaloSegundos?: number | null,
  timeZone: string = ZONA_POR_DEFECTO,
): string {
  if (intervaloSegundos) return t("Every {intervaloSegundos} seconds (fixed interval)", { intervaloSegundos });
  if (!expresion) return "—";
  if (validarCron(expresion) !== null) return t("Custom: {expresion}", { expresion });
  const [m, h, dom, mes, dow] = normalizarCron(expresion).split(" ");
  const minutos = valoresDeCampo(m, 0, 59) ?? [];
  const horas = valoresDeCampo(h, 0, 23) ?? [];
  const diaTexto = dow === "*" ? t("every day") : textoDeDias(valoresDeCampo(dow, 0, 7) ?? []);
  const soloDiario = dom === "*" && mes === "*";

  if (soloDiario && h === "*" && dow === "*") {
    if (m === "*") return t("Every minute");
    const paso = ESPECIAL.exec(m);
    if (paso) return Number(paso[1]) === 1 ? t("Every minute") : t("Every {paso} minutes", { paso: paso[1] });
    if (minutos.length === 1) return t("Every hour, at minute {minutos}", { minutos: minutos[0] });
    return t("Every hour, at minutes {unir}", { unir: unir(minutos.map(String)) });
  }
  if (soloDiario && minutos.length === 1 && h !== "*") {
    const minuto = minutos[0];
    // PLT-10: primero la hora del negocio, que es la que se lee.
    const aLas = horas.map(
      (hh) => t("{horaEnZona} in {etiquetaZona} ({hORA} UTC)", { horaEnZona: horaEnZona(hh, minuto, timeZone), etiquetaZona: etiquetaZona(timeZone), hORA: HORA(hh, minuto) }),
    );
    const prefijo = `${diaTexto[0].toUpperCase()}${diaTexto.slice(1)}`;
    return horas.length === 1 ? t("{prefijo} at {aLas}", { prefijo, aLas: aLas[0] }) : t("{prefijo} at {unir}", { prefijo, unir: unir(aLas) });
  }
  return t("Custom: {normalizarCron}", { normalizarCron: normalizarCron(expresion) });
}

/** Horarios frecuentes para no escribir la expresión a mano. */
export const PRESETS_CRON: { label: string; value: string }[] = localizedList(() => [
  { label: t("Every 5 minutes"), value: "*/5 * * * *" },
  { label: t("Every 15 minutes"), value: "*/15 * * * *" },
  { label: t("Every 30 minutes"), value: "*/30 * * * *" },
  { label: t("Every hour"), value: "0 * * * *" },
  { label: t("Every day at 08:00 in Colombia"), value: "0 13 * * *" },
  { label: t("Every day at 03:00 in Colombia"), value: "0 8 * * *" },
  { label: t("Monday to Friday at 08:00 in Colombia"), value: "0 13 * * 1-5" },
]);

// ----------------------------------------------------------------------------- textos de acción
export function confirmacionDeCron(accion: AccionDeBoton, cron: Pick<Cron, "label" | "sensitive" | "paused">): ConfirmOptions {
  const que = quoted(cron.label);
  switch (accion) {
    case "run":
      return {
        title: t("Run {que} now?", { que }),
        description: cron.sensitive
          ? t("This cron charges or messages customers: it will run once, immediately and for all the businesses it applies to, even if it's paused. This can't be undone.")
          : t("It will run once, immediately and for all the businesses it applies to, even if it's paused. The result appears in the history."),
        confirmLabel: t("Run now"),
        destructive: cron.sensitive,
      };
    case "pause":
      return {
        title: t("Pause {que}?", { que }),
        description: cron.sensitive
          ? t("It will stop running until you resume it. Meanwhile, the charges or notices it handles won't happen: nothing recovers them automatically. You can run it by hand if needed.")
          : t("It will stop running until you resume it. You can run it by hand meanwhile."),
        confirmLabel: t("Pause"),
        destructive: cron.sensitive,
      };
    case "resume":
      return {
        title: t("Resume {que}?", { que }),
        description: t("It runs on its schedule again, starting from the next scheduled time."),
        confirmLabel: t("Resume"),
        destructive: false,
      };
  }
}

export function confirmacionDeHorario(cron: Pick<Cron, "label" | "sensitive">, nueva: string): ConfirmOptions | null {
  if (!cron.sensitive) return null;
  return {
    title: t("Reschedule “{label}”?", { label: cron.label }),
    description: t("It will run like this: {describirCron}. This cron charges or messages customers: a wrong schedule can overcharge, notify at the wrong time or not at all. The beat applies it in under a minute, without restarting.", { describirCron: describirCron(nueva) }),
    confirmLabel: t("Reschedule"),
    destructive: true,
  };
}

// ----------------------------------------------------------------------------- tiempos
/** 850 ms · 12,4 s · 3 min 5 s. */
export function formatDuracion(ms: number | null | undefined): string {
  if (ms == null) return "—";
  if (ms < 1000) return `${ms} ms`;
  const segundos = ms / 1000;
  if (segundos < 60) return `${segundos.toLocaleString(localeTag(), { maximumFractionDigits: 1 })} s`;
  const minutos = Math.floor(segundos / 60);
  return `${minutos} min ${Math.round(segundos - minutos * 60)} s`;
}

/** Cuánto falta (o hace) para una fecha, en español corto: «en 5 min», «hace 2 h». */
export function distanciaRelativa(iso: string | null | undefined, ahora: Date = new Date()): string {
  if (!iso) return "—";
  const dif = new Date(iso).getTime() - ahora.getTime();
  const futuro = dif >= 0;
  const segundos = Math.round(Math.abs(dif) / 1000);
  let cuerpo: string;
  if (segundos < 60) cuerpo = t("a few seconds");
  else if (segundos < 3600) cuerpo = `${Math.round(segundos / 60)} min`;
  else if (segundos < 86400) cuerpo = `${Math.round(segundos / 3600)} h`;
  else cuerpo = `${Math.round(segundos / 86400)} d`;
  return futuro ? t("in {cuerpo}", { cuerpo }) : t("{cuerpo} ago", { cuerpo });
}

/** Margen antes de llamar «atrasado» a un cron: el planificador revisa cada minuto. */
const MARGEN_DE_ATRASO_MS = 5 * 60_000;

/**
 * Un cron atrasado (PLT-10): no está en pausa y su próxima ejecución ya pasó. Devuelve «8 d», «3 h»…
 * o `null` si va a tiempo.
 */
export function atraso(cron: Pick<Cron, "paused" | "next_run_at">, ahora: Date = new Date()): string | null {
  if (cron.paused || !cron.next_run_at) return null;
  const dif = ahora.getTime() - new Date(cron.next_run_at).getTime();
  if (dif <= MARGEN_DE_ATRASO_MS) return null;
  return distanciaRelativa(cron.next_run_at, ahora).replace(/^hace /, "");
}

/** «3 crons · 1 con fallo · 1 en pausa · 2 atrasados», sin los ceros. */
export function resumenDeCrons(crons: Cron[], ahora: Date = new Date()): string {
  const conFallo = crons.filter((c) => c.estado === "failing").length;
  const pausados = crons.filter((c) => c.paused).length;
  const atrasados = crons.filter((c) => atraso(c, ahora) !== null).length;
  const ejecutando = crons.filter((c) => c.estado === "running").length;
  return [
    `${crons.length} ${crons.length === 1 ? t("cron job") : t("cron jobs")}`,
    conFallo > 0 ? t("{conFallo} failing", { conFallo }) : null,
    pausados > 0 ? t("{pausados} paused", { pausados }) : null,
    atrasados > 0 ? (atrasados === 1 ? t("{atrasados} late", { atrasados }) : t("{atrasados} late||atrasados", { atrasados })) : null,
    ejecutando > 0 ? t("{ejecutando} running", { ejecutando }) : null,
  ]
    .filter(Boolean)
    .join(" · ");
}
