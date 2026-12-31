/**
 * Las habilidades de un agente con las acciones que trae cada una (HU-AOS-95, `GET /admin/agents/{id}/posibles`).
 * Lógica pura para la ficha («Lo que sabe») y Personalizar › Habilidades.
 */
import type { AgentPosibles } from "@/lib/api/types";
import { agruparAcciones, grupoDeAccion } from "@/lib/grupos-de-acciones";
import { textoDeHabilidad } from "@/lib/habilidades-del-agente";
import { localized, t } from "@/lib/i18n";

/** `superpoder`: no está en el borrador, pero un superpoder encendido la usa en su momento (D-67). */
export type EstadoDeAccion = "encendida" | "apagada" | "superpoder" | "sin_agregar";

export const TEXTO_DE_ESTADO: Record<EstadoDeAccion, string> = localized(() => ({
  encendida: t("On||acción"),
  apagada: t("Off||acción"),
  superpoder: t("Used by a superpower"),
  sin_agregar: t("Not added"),
}));

export type OperacionDeDatos = AgentPosibles["customer_data"][number];

export type SeccionDeAcciones = {
  id: string;
  titulo: string;
  descripcion: string;
  tipo: "especialidad" | "datos" | "transversal" | "otras";
  /** Las que están en el borrador: se pueden encender, apagar, limitar o confirmar. */
  acciones: string[];
  /** Las que trae la habilidad y no están en el borrador: solo se muestran. */
  disponibles: string[];
  /** Una transversal que el agente todavía no tiene. */
  sinAgregar?: boolean;
};

const GRUPO_DE_DATOS = "clientes";
export const TEXTOS = localized(() => ({
  tituloDeDatos: t("Customer details"),
  descripcionDeDatos: t("What the agent asks for, looks up and remembers about each customer."),
  descripcionDeEspecialidad: t("What it does because it's this type of agent. It always comes with it."),
}));

/** El estado de cada acción del borrador, por nombre. Incluye la búsqueda en documentos. */
export function estadosDelBorrador(contenido: Record<string, unknown> | null | undefined): Record<string, EstadoDeAccion> {
  const tools = Array.isArray(contenido?.tools) ? contenido.tools : [];
  const salida: Record<string, EstadoDeAccion> = {};
  for (const t of tools as unknown[]) {
    if (!t || typeof t !== "object") continue;
    const { tool, enabled } = t as { tool?: unknown; enabled?: unknown };
    if (typeof tool === "string" && !(tool in salida)) salida[tool] = enabled === false ? "apagada" : "encendida";
  }
  return salida;
}

export function estadoDeAccion(
  tool: string,
  enBorrador: Record<string, EstadoDeAccion>,
  porSuperpoder: readonly string[],
): EstadoDeAccion {
  return enBorrador[tool] ?? (porSuperpoder.includes(tool) ? "superpoder" : "sin_agregar");
}

/** Las acciones del borrador que tratan los datos del cliente: son del core, no vienen en `/posibles`. */
export function accionesDeDatos(enElAgente: readonly string[], grupos: Record<string, string> = {}): string[] {
  return enElAgente.filter((t) => grupoDeAccion(t, grupos[t]).id === GRUPO_DE_DATOS);
}

/**
 * Las acciones de Personalizar repartidas por habilidad: la de especialidad, Datos del cliente, las transversales que
 * su tipo admite y, al final, lo que no es de ninguna (conversación, leads, acciones propias) por grupo. Cada acción
 * del borrador sale una sola vez y ninguna se pierde.
 */
export function seccionesPorHabilidad(
  enElAgente: readonly string[],
  posibles: AgentPosibles,
  grupos: Record<string, string> = {},
): SeccionDeAcciones[] {
  const pendientes = new Set(enElAgente);
  const tomar = (tools: readonly string[]) => tools.filter((t) => pendientes.delete(t));
  const secciones: SeccionDeAcciones[] = [];

  if (posibles.specialty) {
    const tools = posibles.specialty.tools.map((t) => t.name);
    const acciones = tomar(tools);
    secciones.push({
      id: posibles.specialty.id,
      titulo: posibles.specialty.name,
      descripcion: TEXTOS.descripcionDeEspecialidad,
      tipo: "especialidad",
      acciones,
      disponibles: tools.filter((t) => !acciones.includes(t)),
    });
  }
  const deTransversales = posibles.transversal.map((h): SeccionDeAcciones => {
    const tools = h.tools.map((t) => t.name);
    const acciones = tomar(tools);
    const { nombre, descripcion } = textoDeHabilidad(h.pack_id);
    return {
      id: h.pack_id,
      titulo: nombre,
      descripcion,
      tipo: "transversal",
      acciones,
      disponibles: tools.filter((t) => !acciones.includes(t)),
      sinAgregar: h.status === "sin_agregar",
    };
  });
  const deDatos = tomar(accionesDeDatos([...pendientes], grupos));
  if (deDatos.length > 0 || posibles.customer_data.length > 0) {
    secciones.push({
      id: "datos-del-cliente",
      titulo: TEXTOS.tituloDeDatos,
      descripcion: TEXTOS.descripcionDeDatos,
      tipo: "datos",
      acciones: deDatos,
      disponibles: [],
    });
  }
  secciones.push(...deTransversales);
  for (const { grupo, acciones } of agruparAcciones([...pendientes].map((tool) => ({ tool, grupo: grupos[tool] })))) {
    secciones.push({
      id: `grupo-${grupo.id}`,
      titulo: grupo.titulo,
      descripcion: grupo.descripcion,
      tipo: "otras",
      acciones: acciones.map((a) => a.tool),
      disponibles: [],
    });
  }
  return secciones;
}

/** «3 de 5 acciones encendidas»; vacío si no hay ninguna. */
export function resumenDeEncendidas(encendidas: number, total: number): string {
  if (total === 0) return "";
  return total === 1
    ? t("{encendidas} of {total} action on", { encendidas, total })
    : t("{encendidas} of {total} actions on", { encendidas, total });
}

/** Solo se ofrecen las transversales que admite el tipo del agente; una ya agregada se sigue mostrando para quitarla. */
export function habilidadesAdmitidas<T extends { pack_id: string; installed: boolean }>(
  habilidades: T[],
  posibles: AgentPosibles | null,
): T[] {
  if (!posibles?.type_key) return habilidades;
  const admitidas = new Set(posibles.transversal.map((t) => t.pack_id));
  return habilidades.filter((h) => h.installed || admitidas.has(h.pack_id));
}

