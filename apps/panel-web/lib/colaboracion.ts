/**
 * Colaboración entre agentes (HU-AOS-26): lógica pura de la vista de permisos y de «Probar una
 * frase». Los permisos son los enlaces del grafo A2A del negocio (ADR-0116, adenda HU-AOS-18):
 * quién puede pasar la conversación, encargar o consultar a quién.
 */
import { pct as signoPct } from "@/lib/i18n";
import type { Link, RoutePreview } from "@/lib/api/types";
import { localizedList, t } from "@/lib/i18n";

export type Modo = "handoff" | "delegate" | "query";

/** En el orden en que se muestran. */
export const MODOS: { modo: Modo; etiqueta: string; ayuda: string; frase: string }[] = localizedList(() => [
  {
    modo: "handoff",
    etiqueta: t("Hand over the conversation"),
    frase: t("hand the conversation to"),
    ayuda: t("It hands over the customer with everything they've already given; from the next message on, the other one handles them."),
  },
  {
    modo: "delegate",
    etiqueta: t("Delegate"),
    frase: t("delegate a flow to"),
    ayuda: t("It asks the other to run a flow in its area with the customer's data, without handing over the conversation."),
  },
  {
    modo: "query",
    etiqueta: t("Consult"),
    frase: t("consult"),
    ayuda: t("It asks for a detail from its area (for example, a status) and keeps handling the conversation."),
  },
]);

/** Un permiso tal como se edita: el par y sus modos. El resto de campos del enlace se conserva. */
export interface Permiso {
  from_agent_id: string;
  to_agent_id: string;
  modes: Modo[];
  /** Los demás campos del enlace guardado (intenciones, límites…), intactos al guardar. */
  resto?: Omit<Link, "from_agent_id" | "to_agent_id" | "modes">;
}

export interface AgenteMin {
  id: string;
  name: string;
}

export function desdeEnlaces(links: Link[]): Permiso[] {
  return links.map(({ from_agent_id, to_agent_id, modes, ...resto }) => ({
    from_agent_id,
    to_agent_id,
    modes: modes.filter((m): m is Modo => m === "handoff" || m === "delegate" || m === "query"),
    resto,
  }));
}

export function tieneModo(permisos: Permiso[], desde: string, hacia: string, modo: Modo): boolean {
  return permisos.some((p) => p.from_agent_id === desde && p.to_agent_id === hacia && p.modes.includes(modo));
}

/** Activa o quita un modo de un par. Un par sin modos desaparece (el grafo no guarda vacíos). */
export function conModo(permisos: Permiso[], desde: string, hacia: string, modo: Modo, activo: boolean): Permiso[] {
  const actual = permisos.find((p) => p.from_agent_id === desde && p.to_agent_id === hacia);
  const otros = permisos.filter((p) => p !== actual);
  const modos = new Set<Modo>(actual?.modes ?? []);
  if (activo) modos.add(modo);
  else modos.delete(modo);
  if (modos.size === 0) return otros;
  const ordenados = MODOS.map((m) => m.modo).filter((m) => modos.has(m));
  return [...otros, { from_agent_id: desde, to_agent_id: hacia, modes: ordenados, resto: actual?.resto }];
}

/** Lo que se manda a `PUT /admin/a2a/graph`: cada par con sus modos y los campos que ya tenía. */
export function paraGuardar(permisos: Permiso[]): Record<string, unknown>[] {
  return permisos
    .filter((p) => p.modes.length > 0 && p.from_agent_id !== p.to_agent_id)
    .map((p) => ({ ...(p.resto ?? {}), from_agent_id: p.from_agent_id, to_agent_id: p.to_agent_id, modes: p.modes }));
}

/** ¿Cambió algo frente a lo guardado? (sin importar el orden). */
export function hayCambios(guardados: Permiso[], actuales: Permiso[]): boolean {
  const clave = (ps: Permiso[]) =>
    ps
      .filter((p) => p.modes.length > 0)
      .map((p) => `${p.from_agent_id}>${p.to_agent_id}:${[...p.modes].sort().join(",")}`)
      .sort()
      .join("|");
  return clave(guardados) !== clave(actuales);
}

/**
 * Ciclos de «pasar la conversación» (A → B → … → A), con los nombres de los agentes. No bloquean
 * (devolver el control es legítimo), pero se avisan antes de guardar. Misma regla que
 * `advertencias()` del backend: caminos de hasta 6 agentes, cada ciclo una sola vez.
 */
export function ciclosDeHandoff(permisos: Permiso[], nombres: Record<string, string>): string[] {
  const aristas = new Map<string, Set<string>>();
  for (const p of permisos) {
    if (!p.modes.includes("handoff")) continue;
    if (!aristas.has(p.from_agent_id)) aristas.set(p.from_agent_id, new Set());
    aristas.get(p.from_agent_id)!.add(p.to_agent_id);
  }
  const ciclos = new Set<string>();
  const visitar = (nodo: string, camino: string[]) => {
    for (const siguiente of [...(aristas.get(nodo) ?? [])].sort()) {
      const i = camino.indexOf(siguiente);
      if (i >= 0) {
        const ciclo = camino.slice(i);
        const menor = ciclo.indexOf([...ciclo].sort()[0]);
        ciclos.add([...ciclo.slice(menor), ...ciclo.slice(0, menor)].join(">"));
      } else if (camino.length < 6) {
        visitar(siguiente, [...camino, siguiente]);
      }
    }
  };
  for (const inicio of [...aristas.keys()].sort()) visitar(inicio, [inicio]);
  return [...ciclos].sort().map((c) => {
    const ids = c.split(">");
    return [...ids, ids[0]].map((id) => nombres[id] ?? t("an agent")).join(" → ");
  });
}

/** Las advertencias del servidor (`ciclo_handoff:<id>><id>`) con nombres. */
export function advertenciasLegibles(warnings: string[], nombres: Record<string, string>): string[] {
  return warnings.map((w) => {
    if (!w.startsWith("ciclo_handoff:")) return w;
    const ids = w.slice("ciclo_handoff:".length).split(">");
    return [...ids, ids[0]].map((id) => nombres[id] ?? t("an agent")).join(" → ");
  });
}

/** Mensaje claro para un código de error de la API del grafo. */
export function mensajeDeError(code: string | undefined, porDefecto?: string): string {
  switch (code) {
    case "modo_no_permitido":
      return t("That permission type doesn't exist. Use hand over the conversation, delegate or consult.");
    case "autollamada":
      return t("An agent can't give itself permission.");
    case "enlace_repetido":
      return t("There are two permissions for the same pair of agents. Reload the page and try again.");
    case "agente_desconocido":
      return t("One of the agents no longer exists in your business. Reload the page.");
    case "demasiados_enlaces":
      return t("That's too many permissions (200 maximum).");
    case "sin_release_activa":
      return t("This connection doesn't have an active version yet: publish one to test it.");
    default:
      return porDefecto ?? t("Couldn't complete it. Try again.");
  }
}

/** ¿Puede editar los permisos? Igual que el editor de agentes: master, o `settings` en escritura. */
export function puedeEditarPermisos(me: {
  role?: string | null;
  permissions?: Record<string, string | null | undefined> | null;
}): boolean {
  return me.role === "master" || me.permissions?.settings === "write";
}

// ---------------------------------------------------------------- probar una frase

export interface Explicacion {
  agente: string;
  porque: string;
  avisos: string[];
}

function porcentaje(valor: number | null | undefined): string {
  return valor == null ? "" : `${Math.round(valor * 100)}${signoPct()}`;
}

/** El resultado de «Probar una frase» en lenguaje claro. */
export function explicarPrueba(p: RoutePreview, nombresPorKey: Record<string, string>): Explicacion {
  const agente = nombresPorKey[p.agent_key] ?? p.agent_key;
  let porque: string;
  if (p.source === "rule") {
    porque = t("The Coordinator's rule “{rule_id}” decides it.", { rule_id: p.rule_id ?? t("unnamed") });
  } else if (p.source === "trigger") {
    porque = t("The phrase looks like the examples of “{procedure_title}” ({porcentaje} match).", { procedure_title: p.procedure_title ?? p.procedure_id ?? t("a flow"), porcentaje: porcentaje(p.confidence) });
  } else {
    porque = p.candidates.length
      ? t("No flow matches clearly enough: the default agent handles it.")
      : t("The phrase doesn't look like any flow: the default agent handles it.");
  }
  const avisos: string[] = [];
  if (p.mode === "shadow") {
    avisos.push(t("Routing is in observation mode: it decides and records it, but the default agent still handles conversations."));
  }
  if (p.not_evaluated_rules.length) {
    avisos.push(
      t("Without a real conversation, rules based on customer data, stage or time aren't evaluated: {not_evaluated_rules}.", { not_evaluated_rules: p.not_evaluated_rules.join(", ") }),
    );
  }
  return { agente, porque, avisos };
}

/** Un permiso en una frase (AGT-13): «Agenda puede consultarle a Ventas». */
export function fraseDePermiso(desde: string, hacia: string, frase: string, activo = true): string {
  return activo ? t("{desde} can {frase} {hacia}", { desde, frase, hacia }) : t("{desde} can't {frase} {hacia}", { desde, frase, hacia });
}
