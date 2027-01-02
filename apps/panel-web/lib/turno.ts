/**
 * Depurador del turno y «En curso» (HU-AOS-28, ADR-0169): lógica pura de la vista. Traduce los
 * códigos del kernel a lenguaje claro (nunca un enum crudo) y arma los resúmenes.
 */
import type { InProgressMissing, InProgressTask, TurnDetail, TurnStep, TurnTaskEvent } from "@/lib/api/types";
import { formatLatency } from "@/lib/format";
import { localized, t as texto } from "@/lib/i18n";
import { conTildes } from "@/lib/tildes";

/** `pack_commerce.contratar_plan` → «contratar plan»; `crear_pedido` → «crear pedido». */
export function humanizar(id: string | null | undefined): string {
  if (!id) return "";
  const ultimo = id.includes(".") ? id.slice(id.lastIndexOf(".") + 1) : id;
  return conTildes(ultimo.replace(/[_-]+/g, " ").trim());
}

export const TIPO_DE_PASO: Record<string, string> = localized(() => ({
  command: texto("Agent command"),
  action: texto("Action"),
  engine: texto("Procedure engine"),
  escalation: texto("Escalation"),
  verifier: texto("Verifier"),
  guardrail: texto("Reply limit"),
  other: texto("Other"),
}));

const DECISION: Record<string, string> = localized(() => ({
  routed: texto("Handled the turn"),
  blocked: texto("Blocked the turn"),
  escalated: texto("Handed off to a person"),
  ignored: texto("Didn't reply (message ignored)"),
}));

const ESTADO: Record<string, string> = localized(() => ({
  replied: texto("Replied"),
  neutral: texto("Replied with a neutral message"),
  escalated: texto("Handed off to a person"),
  silent: texto("Didn't reply"),
  failed: texto("Failed"),
}));

const CARRIL: Record<string, string> = localized(() => ({
  stable: texto("published version"),
  canary: texto("test version"),
  pinned: texto("pinned version"),
  legacy: texto("previous mode, without versions"),
}));

const VEREDICTO: Record<string, string> = localized(() => ({
  pass: texto("Passed"),
  fail: texto("Rejected the reply"),
  unverifiable: texto("Couldn't verify"),
  error: texto("Error while verifying"),
}));

const ACCION_DEL_PASO: Record<string, string> = localized(() => ({
  execute: texto("ran"),
  denied: texto("was denied"),
  confirmation_required: texto("asked the customer to confirm"),
}));

export function textoDeDecision(outcome: string): string {
  return DECISION[outcome] ?? humanizar(outcome);
}

export function textoDeEstado(status: string | null | undefined): string | null {
  return status ? (ESTADO[status] ?? humanizar(status)) : null;
}

export function textoDeVeredicto(verdict: string): string {
  return VEREDICTO[verdict] ?? humanizar(verdict);
}

/** El resumen de una línea del turno: quién lo atendió, con qué versión y cuánto tardó. */
export function resumenDelTurno(t: TurnDetail): string {
  const partes: string[] = [textoDeEstado(t.status) ?? textoDeDecision(t.decision.outcome)];
  const agente = t.decision.final_agent ?? t.decision.active_agent;
  if (agente) partes.push(agente.name);
  if (t.release_number != null) partes.push(texto("version {release_number}{value}", { release_number: t.release_number, value: t.lane ? ` (${CARRIL[t.lane] ?? t.lane})` : "" }));
  else if (t.lane) partes.push(CARRIL[t.lane] ?? t.lane);
  if (t.latency_ms != null) partes.push(formatLatency(t.latency_ms));
  return partes.join(" · ");
}

/** Hubo traspaso a otro agente en el turno. */
export function huboTraspaso(t: TurnDetail): boolean {
  const a = t.decision.active_agent?.instance_id;
  const b = t.decision.final_agent?.instance_id;
  return a != null && b != null && a !== b;
}

/** El título de un paso: «Acción crear pedido: se ejecutó», «Comando del agente: actualizar tarea». */
export function tituloDePaso(p: TurnStep): string {
  const tipo = TIPO_DE_PASO[p.kind] ?? texto("Step");
  const que = humanizar(p.name);
  if (p.kind === "action") return `${tipo} ${que}: ${ACCION_DEL_PASO[p.action] ?? humanizar(p.action)}`;
  if (p.kind === "command") return `${tipo}: ${humanizar(p.action)}`;
  return que && que !== humanizar(p.action) ? `${tipo}: ${humanizar(p.action)}` : tipo;
}

/** Resultado de un paso sin valores: bien, falló (con sus códigos) o nada que decir. */
export function resultadoDePaso(p: TurnStep): { texto: string; tono: "success" | "danger" | "neutral" } | null {
  if (p.ok === true) return { texto: texto("Good"), tono: "success" };
  if (p.ok === false) {
    return { texto: p.error_codes.length ? texto("Failed: {error_codes}", { error_codes: p.error_codes.map(humanizar).join(", ") }) : texto("Failed"), tono: "danger" };
  }
  return null;
}

const EVENTO: Record<string, string> = localized(() => ({
  started: texto("Started the task"),
  slot_set: texto("Saved a detail"),
  slot_cleared: texto("Deleted a detail"),
  stage_entered: texto("Moved to the next stage"),
  precondition_failed: texto("A condition wasn't met"),
  action_requested: texto("Requested an action"),
  action_succeeded: texto("The action succeeded"),
  action_failed: texto("The action failed"),
  confirmation_requested: texto("Asked the customer to confirm"),
  confirmed: texto("The customer confirmed"),
  suspended: texto("Paused the task"),
  resumed: texto("Resumed the task"),
  owner_changed: texto("Changed the agent in charge"),
  revalidated: texto("Adapted to a new version"),
  episode_expired: texto("Expired from inactivity"),
  completed: texto("Finished the task"),
  cancelled: texto("Canceled||se-cancelo"),
  failed: texto("The task failed"),
  escalated: texto("Handed off to a person"),
  taken: texto("A person took over"),
  released: texto("The person handed it back"),
}));

/** Un evento de tarea en una línea: «Guardó un dato: correo», «Pasó de etapa: datos». */
export function textoDeEvento(e: TurnTaskEvent): string {
  const base = EVENTO[e.type] ?? humanizar(e.type);
  const d = e.data ?? {};
  const detalle = (d.slot ?? d.name ?? d.action ?? d.stage ?? d.to_stage ?? d.reason) as unknown;
  return typeof detalle === "string" && detalle ? `${base}: ${humanizar(detalle)}` : base;
}

// ---------------------------------------------------------------- «En curso»

/** Lo que falta en lenguaje claro: «Falta el correo», «Falta que el cliente confirme este paso». */
export function textoDeFalta(m: InProgressMissing): string {
  switch (m.kind) {
    case "confirmar_dato":
      return texto("Still to confirm: {label}", { label: m.label });
    case "confirmar_etapa":
      return texto("The customer still needs to confirm this step");
    case "accion":
      return texto("Still to run: {label}", { label: m.label });
    case "dato_accion":
      return texto("A system-provided value is missing: {label}", { label: m.label });
    default:
      return texto("Missing: {label}", { label: m.label });
  }
}

const ESTADO_TAREA: Record<string, string> = localized(() => ({
  active: texto("In progress"),
  suspended: texto("Paused||en-pausa"),
  escalated: texto("Handed off to a person"),
}));

export function estadoDeTarea(t: InProgressTask): string {
  return ESTADO_TAREA[t.status] ?? humanizar(t.status);
}

/** Por qué no hay lista de lo que falta, o el texto cuando no falta nada. */
export function textoSinFaltas(t: InProgressTask): string {
  if (t.missing_reason === "definicion_no_disponible") {
    return texto("Couldn't work out what's missing: this process's version is no longer available.");
  }
  return t.pending_confirmation ? texto("Only the customer's confirmation is left.") : texto("Nothing else is needed to continue with this stage.");
}

/** Valor visible de un dato (los de pago ya llegan enmascarados). */
export function valorDeDato(valor: unknown): string {
  if (valor == null) return "—";
  if (typeof valor === "string") return valor;
  if (typeof valor === "number" || typeof valor === "boolean") return String(valor);
  return JSON.stringify(valor);
}

const ENVIO: Record<string, string> = localized(() => ({
  pending: texto("Pending"),
  queued: texto("Queued"),
  sent: texto("Sent"),
  delivered: texto("Delivered"),
  read: texto("Read"),
  failed: texto("Not sent||no-enviado"),
}));

const CONSUMO: Record<string, string> = localized(() => ({
  turn: texto("Reply"),
  agent_run: texto("Agent"),
  classifier: texto("Classifier"),
  composer: texto("Writing"),
  embedding: texto("Knowledge search"),
  eval: texto("Evaluation"),
}));

const MODO_A2A: Record<string, string> = localized(() => ({ handoff: texto("Handoff"), delegate: texto("Delegation"), query: texto("Query") }));

export function estadoDeEnvio(status: string | null | undefined): string {
  return status ? (ENVIO[status] ?? humanizar(status)) : texto("No status");
}

export function tipoDeConsumo(kind: string): string {
  return CONSUMO[kind] ?? humanizar(kind);
}

const ESTADO_A2A: Record<string, string> = localized(() => ({
  open: texto("In progress"),
  accepted: texto("Accepted"),
  completed: texto("Completed"),
  denied: texto("Not allowed"),
  failed: texto("Failed"),
  loop_detected: texto("Stopped: they were going in circles"),
  budget_exhausted: texto("Stopped: it reached its limit"),
}));

export function estadoEntreAgentes(status: string): string {
  return ESTADO_A2A[status] ?? humanizar(status);
}

export function modoEntreAgentes(mode: string | null | undefined): string {
  return mode ? (MODO_A2A[mode] ?? humanizar(mode)) : texto("Operations");
}
