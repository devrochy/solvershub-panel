import type { AgentOverviewItem, AgentsOverview } from "@/lib/api/types";

/**
 * Qué módulos del negocio están habilitados (regla del dueño, 2026-11-12): un módulo se
 * habilita cuando tiene un **especialista publicado** y su pack está encendido. Sin
 * especialista, el módulo se ve en el menú con candado y su página explica qué falta
 * (publicar el agente, crearlo o mejorar el plan); no deja interactuar con los datos.
 *
 * La clave del agente es la de su plantilla (`core/presets/plantillas/*.json`); el pack es
 * el que esa plantilla habilita (ADR-0139).
 */
export const PACK_DEL_AGENTE: Readonly<Record<string, string>> = {
  ventas: "pack_commerce",
  agenda: "pack_calendar",
  cobranza: "pack_cobranza",
  suscripciones: "pack_subscriptions",
};

/** Los packs que el panel muestra como módulos de negocio (Agenda, Ventas, Suscripciones, Cobranza). */
export const PACKS_DE_MODULO = [
  "pack_commerce",
  "pack_calendar",
  "pack_subscriptions",
  "pack_cobranza",
] as const;

/**
 * Por qué un módulo está o no disponible:
 * - `publicar`: su agente existe pero nadie lo ha publicado, y el plan tiene cupo;
 * - `crear`: no hay agente de ese tipo y el plan tiene cupo;
 * - `plan`: el plan ya no admite otro agente publicado (o no se sabe el cupo y no hay agente);
 * - `pack`: hay agente publicado, pero sin la habilidad.
 */
export type EstadoModulo = "habilitado" | "publicar" | "crear" | "plan" | "pack";

/** Con cualquier motivo de bloqueo la entrada lleva candado. Sin estado (entrada sin pack), nunca. */
export function estaBloqueado(estado: EstadoModulo | undefined): estado is Exclude<EstadoModulo, "habilitado"> {
  return estado !== undefined && estado !== "habilitado";
}

export type PacksDelNegocio = Record<string, { enabled: boolean }>;

/**
 * ¿El agente es un especialista vivo que cubre un módulo? Cuenta el `specialist` y el
 * `backoffice` (los dos atienden trabajo del negocio); nunca el Coordinador (`core`).
 */
export function cuentaParaModulo(
  agente: Pick<AgentOverviewItem, "key" | "source_template" | "kind" | "published" | "virtual">,
): boolean {
  return agente.kind !== "core" && agente.published && !agente.virtual;
}

// `source_template` es el tipo real del agente; la key puede ser `ventas_2` en el segundo
// agente del mismo tipo (HU-AOS-68).
function packDe(agente: Pick<AgentOverviewItem, "key" | "source_template">): string | undefined {
  return PACK_DEL_AGENTE[agente.source_template ?? agente.key] ?? PACK_DEL_AGENTE[agente.key];
}

/** Packs que tienen al menos un especialista publicado. */
export function packsConAgente(agentes: Pick<AgentsOverview, "items"> | null): Set<string> {
  const packs = new Set<string>();
  for (const agente of agentes?.items ?? []) {
    const pack = cuentaParaModulo(agente) ? packDe(agente) : undefined;
    if (pack) packs.add(pack);
  }
  return packs;
}

/** Packs cuyo agente ya existe y solo falta publicar. Un agente archivado no cuenta. */
function packsPorPublicar(agentes: Pick<AgentsOverview, "items">): Set<string> {
  const packs = new Set<string>();
  for (const agente of agentes.items) {
    if (agente.kind === "core" || agente.virtual || agente.published || agente.status === "archived") continue;
    const pack = packDe(agente);
    if (pack) packs.add(pack);
  }
  return packs;
}

/**
 * Estado de cada pack-módulo. `agentes === null` (sin permiso `agents` o consulta fallida)
 * conserva la regla anterior: manda el pack. Con datos de agentes, la regla es estricta.
 */
export function estadosDeModulos(
  packs: PacksDelNegocio,
  agentes: Pick<AgentsOverview, "items" | "cuota_agentes"> | null,
): Record<string, EstadoModulo> {
  const conAgente = packsConAgente(agentes);
  const porPublicar = agentes ? packsPorPublicar(agentes) : new Set<string>();
  const cuota = agentes?.cuota_agentes;
  const estados: Record<string, EstadoModulo> = {};
  for (const pack of PACKS_DE_MODULO) {
    // Un pack que no vino en la consulta no se bloquea (la consulta pudo fallar).
    const encendido = packs[pack]?.enabled !== false;
    if (agentes === null) {
      estados[pack] = encendido ? "habilitado" : "pack";
    } else if (conAgente.has(pack)) {
      estados[pack] = encendido ? "habilitado" : "pack";
    } else if (cuota && !cuota.allowed) {
      estados[pack] = "plan";
    } else if (porPublicar.has(pack)) {
      estados[pack] = "publicar";
    } else {
      // Sin el cupo (el billing no respondió) no se promete que el plan alcance.
      estados[pack] = cuota ? "crear" : "plan";
    }
  }
  return estados;
}

/** ¿La entrada del menú (con su pack) se puede usar? Las que no tienen pack, siempre. */
export function moduloHabilitado(
  estados: Record<string, EstadoModulo>,
  pack: string | undefined,
): boolean {
  return !pack || estados[pack] === "habilitado";
}
