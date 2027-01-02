/**
 * Versiones de una conexión (HU-AOS-27): lógica pura de la vista. Qué es cada versión (activa,
 * candidata, detenida…), si se puede publicar según el gate de pass^k y cómo se explica cada
 * cambio del diff en lenguaje claro.
 */
import type { Evaluation, ReleaseDiff, ReleaseSummary } from "@/lib/api/types";
import { localized, t } from "@/lib/i18n";

export type Estado = "activa" | "candidata" | "detenida" | "anterior" | "retirada";

/**
 * El papel de una versión en la conexión. Las más nuevas que la activa son candidatas.
 * - `detenida`: la detuvo el dueño (`invalid`); no se puede activar.
 * - `retirada`: el sistema la sacó de una prueba por ir peor (`canary_stopped` bloqueante,
 *   HU-AOS-32); tampoco se puede activar.
 * Una prueba que detuvo el dueño no bloquea: la versión vuelve a ser candidata (o anterior).
 */
export function estadoDe(r: ReleaseSummary, numeroActiva: number | null): Estado {
  if (r.active) return "activa";
  if (r.detenida) return r.lifecycle === "canary_stopped" ? "retirada" : "detenida";
  if (r.lifecycle === "invalid") return "detenida";
  if (numeroActiva === null || r.number > numeroActiva) return "candidata";
  return "anterior";
}

export const ETIQUETA_ESTADO: Record<Estado, string> = localized(() => ({
  activa: t("Active"),
  candidata: t("Candidate"),
  detenida: t("Stopped||detenida"),
  anterior: t("Previous"),
  retirada: t("Removed from testing"),
}));

export interface Publicacion {
  /** ¿Se muestra «Publicar a todos» habilitado? */
  puede: boolean;
  /** Por qué no (o un aviso cuando sí se puede sin pruebas). */
  motivo: string | null;
  /** ¿Ofrecer «Medir ahora»? */
  medir: boolean;
}

const MOTIVO_MEDICION: Record<string, string> = localized(() => ({
  en_curso: t("This version's automated tests are running."),
  vencida: t("The last check didn't finish in time. Run it again."),
  fallida: t("The last check failed because of a technical problem (it isn't a rejection). Run it again."),
  tope_alcanzado: t("Your business reached the monthly limit of automated tests."),
  demasiados_intentos: t("The check failed several times today. Ask the SolversHub team for help."),
  sin_escenarios: "",
}));

/**
 * ¿Se puede publicar la candidata? (decisión del dueño, 2026-10-25)
 * - Gate apagado: sí, con el aviso de probarla en el chat de prueba.
 * - Gate cerrado: solo con un veredicto aprobado (o si la medición no encontró escenarios, que pasa
 *   anotada). Si no, el botón no está disponible y se explica por qué; «Medir ahora» cuando aplica.
 */
export function publicacion(ev: Evaluation | null): Publicacion {
  if (!ev || !ev.gate_cerrado) {
    return {
      puede: true,
      motivo: t("This version has no automated tests: try it in “Test assistant” before publishing."),
      medir: false,
    };
  }
  if (ev.veredicto) {
    if (ev.veredicto.aprobado) return { puede: true, motivo: null, medir: false };
    return {
      puede: false,
      motivo: t("It didn't pass the automated tests: some flow scored below the minimum or worse than the active version."),
      medir: false,
    };
  }
  const estado = ev.medicion?.estado ?? null;
  if (estado === "sin_escenarios") {
    return { puede: true, motivo: t("The flows that change don't have automated tests yet: it publishes without being checked."), medir: false };
  }
  if (estado === "en_curso") return { puede: false, motivo: MOTIVO_MEDICION.en_curso, medir: false };
  if (estado === "demasiados_intentos" || estado === "tope_alcanzado") {
    return { puede: false, motivo: MOTIVO_MEDICION[estado], medir: false };
  }
  return {
    puede: false,
    motivo: (estado && MOTIVO_MEDICION[estado]) || t("Before publishing it, it has to be checked with the automated tests."),
    medir: true,
  };
}

/** El aviso de volver a la versión anterior: qué pasa con las conversaciones abiertas. */
export function textoVolverAtras(numero: number): string {
  return (
    t("Starting with each customer's next message, version {numero} is used (within seconds). Ongoing conversations switch right away, without waiting for them to end. Half-done tasks are kept if that version has them; if not, they're canceled, or handed off to a person when there was already a payment or another action that can't be undone.", { numero })
  );
}

/** Al publicar una candidata, las conversaciones en curso terminan con la versión que tenían. */
export function textoPublicar(numero: number): string {
  return (
    t("New conversations will use version {numero}. Ongoing ones stay on the previous version until they end. If something goes wrong, you can go back to the previous one with one click.", { numero })
  );
}

// ---------------------------------------------------------------- diferencias en lenguaje claro

const SECCION: Record<string, string> = localized(() => ({
  persona: t("personality and style"),
  model: t("language model"),
  tools: t("agent superpowers"),
  declarativeTools: t("custom tools"),
  procedures: t("flows"),
  playbooks: t("guides"),
  memory: t("memory"),
  knowledge: t("knowledge"),
  guardrails: t("limits on what it says"),
  exposes: t("what it offers other agents"),
  policies: t("policies"),
  description: t("description"),
  extensions: t("advanced settings"),
  voice: t("assistant voice"),
  episode: t("conversation length"),
  routing: t("split between agents"),
  modelPolicy: t("model for sensitive steps"),
  a2a: t("collaboration limits"),
  composition: t("reply format"),
  responses: t("Coordinator texts"),
}));

const AJUSTE: Record<string, string> = localized(() => ({
  assistant_name: t("assistant name"),
  business_description: t("business description"),
  language: t("language"),
  brand_voice: t("brand voice"),
}));

const MODO: Record<string, string> = localized(() => ({ handoff: t("handing off the conversation"), delegate: t("delegating"), query: t("consulting") }));

export function seccionLegible(clave: string): string {
  return SECCION[clave] ?? t("other settings");
}

export interface Grupo {
  titulo: string;
  lineas: string[];
}

function lista(cosas: string[]): string {
  return cosas.join(", ");
}

/** El diff agrupado como lo lee el dueño. Vacío = la versión no cambia nada visible. */
export function gruposDelDiff(d: ReleaseDiff): Grupo[] {
  const grupos: Grupo[] = [];
  const agentes: string[] = [];
  for (const a of d.agentes) {
    const nombre = a.rol === "core" ? t("Coordinator") : a.nombre;
    if (a.cambio === "nuevo") agentes.push(t("{nombre}: new agent.", { nombre }));
    else if (a.cambio === "retirado") agentes.push(t("{nombre}: leaves the connection.", { nombre }));
    else {
      const partes: string[] = [];
      const secciones = [...new Set((a.secciones ?? []).map(seccionLegible))];
      if (secciones.length) partes.push(t("changes {lista}", { lista: lista(secciones) }));
      if (a.herramientas_agregadas?.length) partes.push(t("adds {lista}", { lista: lista(a.herramientas_agregadas) }));
      if (a.herramientas_quitadas?.length) partes.push(t("removes {lista}", { lista: lista(a.herramientas_quitadas) }));
      if (a.procedimientos_agregados?.length) partes.push(t("new journeys: {lista}", { lista: lista(a.procedimientos_agregados) }));
      if (a.procedimientos_quitados?.length) partes.push(t("leaves {lista}", { lista: lista(a.procedimientos_quitados) }));
      if (a.por_defecto != null) partes.push(a.por_defecto ? t("becomes the default agent") : t("is no longer the default agent"));
      agentes.push(partes.length ? `${nombre}: ${partes.join("; ")}.` : t("{nombre}: another version.", { nombre }));
    }
  }
  if (agentes.length) grupos.push({ titulo: t("Agents"), lineas: agentes });

  const sp = d.superpoderes;
  const superpoderes = sp.habilidades.map((h) =>
    h.cambio === "agregada"
      ? t("{nombre} is turned on.", { nombre: h.nombre })
      : h.cambio === "quitada"
        ? t("{nombre} is turned off.", { nombre: h.nombre })
        : t("{nombre} moves from version {antes} to {ahora}.", { nombre: h.nombre, antes: h.antes, ahora: h.ahora }),
  );
  if (sp.plugins_agregados.length) superpoderes.push(t("New plugins: {lista}.", { lista: lista(sp.plugins_agregados) }));
  if (sp.plugins_quitados.length) superpoderes.push(t("Plugins being removed: {lista}.", { lista: lista(sp.plugins_quitados) }));
  if (superpoderes.length) grupos.push({ titulo: t("Superpowers"), lineas: superpoderes });

  const permisos = d.permisos.map((p) => {
    const modos = (ms: string[]) => lista(ms.map((m) => MODO[m] ?? m));
    if (p.cambio === "agregado") return t("{desde} will be able to {modos} {hacia}.", { desde: p.desde, modos: modos(p.modos_ahora), hacia: p.hacia });
    if (p.cambio === "quitado") return t("{desde} will no longer be able to {modos} {hacia}.", { desde: p.desde, modos: modos(p.modos_antes), hacia: p.hacia });
    return t("{desde} with {hacia}: from {modos} to {modos2}.", { desde: p.desde, hacia: p.hacia, modos: modos(p.modos_antes), modos2: modos(p.modos_ahora) });
  });
  if (permisos.length) grupos.push({ titulo: t("Permissions between agents"), lineas: permisos });

  const otros: string[] = [];
  if (d.otros.ajustes.length) otros.push(t("Assistant settings: {lista}.", { lista: lista(d.otros.ajustes.map((a) => AJUSTE[a] ?? a)) }));
  if (d.otros.playbooks.length) otros.push(t("Business guides: {lista}.", { lista: lista(d.otros.playbooks) }));
  if (d.otros.flujo) otros.push(t("Changes the conversation flow."));
  if (otros.length) grupos.push({ titulo: t("Others"), lineas: otros });
  return grupos;
}

/** Los recorridos que medirá el gate, por su título. */
export function recorridosAMedir(d: ReleaseDiff): string[] {
  return d.medira.map((m) => m.titulo ?? m.procedure_id);
}

/** Mensaje claro para un código de error de la API de versiones. */
export function mensajeDeError(code: string | undefined, porDefecto?: string): string {
  switch (code) {
    case "gate_pendiente":
      return t("Before publishing it, it has to be checked with the automated tests. The check is on its way.");
    case "gate_rechazado":
      return t("It didn't pass the automated tests.");
    case "release_retirada":
      return t("That version was retired and can't be published.");
    case "habilidad_retirada":
      return t("That version uses a skill withdrawn for security reasons: it can't be published.");
    case "ya_activa":
      return t("That version is already the active one.");
    case "ya_detenida":
      return t("That version was already stopped.");
    case "es_canary":
      return t("That version is being tested with some customers: stop the test or publish it from its block.");
    case "canary_en_curso":
      return t("There's a version being tested on this connection: publish it or stop the test first.");
    case "canary_peor":
      return t("It does worse than the current version: it can't be published.");
    case "canary_sin_muestra":
      return t("There aren't enough conversations yet to compare it with the current version.");
    case "canary_senal_dura":
      return t("Several replies from the test version reached customers badly: it can't be published.");
    case "canary_cambiado":
      return t("The test changed while publishing. Check its status and try again.");
    case "canary_no_disponible":
      return t("Testing with some customers isn't available yet.");
    case "sin_canary":
      return t("There's no version being tested on this connection.");
    case "porcentaje_invalido":
      return t("The percentage must be between 1 and 50.");
    case "sin_release_activa":
      return t("The connection has no active version to compare against.");
    case "sin_version_anterior":
      return t("There's no previous version to go back to.");
    case "agente_por_defecto_pausado":
      // La API dice además qué agente es.
      return porDefecto ?? t("The agent that replies by default in that version is paused. Resume it or create a version with another default agent.");
    case "gate_abierto":
      return t("Automated tests aren't turned on for your business.");
    default:
      return porDefecto ?? t("Couldn't complete it. Try again.");
  }
}

/** ¿Puede publicar, volver atrás o detener? Igual que la API: propietario o master. */
export function puedeOperarVersiones(me: {
  role?: string | null;
  tenant?: { role?: string | null } | null;
  permissions?: Record<string, string | null | undefined> | null;
}): boolean {
  if (me.role === "master") return true;
  return me.tenant?.role === "owner" && me.permissions?.connections === "write";
}
