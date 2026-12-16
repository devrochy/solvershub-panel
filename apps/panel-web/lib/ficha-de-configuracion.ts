import type { AgentSkill } from "@/lib/api/types";
import type { FormasDePago, Metodo } from "@/lib/formas-de-pago";
import { CONOCIMIENTO, estadoDeHabilidad, textoDeHabilidad } from "@/lib/habilidades-del-agente";

/**
 * Ficha de configuración de un agente (propuesta «Lo que sabe», fase 1): un resumen legible que se CALCULA desde el
 * estado actual, sin guardar nada. La pantalla y la descarga en Markdown salen del mismo objeto.
 *
 * Solo hechos de configuración: no dice qué hace el agente con un superpoder apagado ni límites de canal. Nunca recibe
 * el `config` de un tipo de pago: de una cuenta solo salen el nombre del tipo y su estado, jamás números ni
 * documentos.
 */

export type EstadoDeLinea = "ok" | "atencion" | "info";

export type LineaDeFicha = { texto: string; estado: EstadoDeLinea };

export type SeccionDeFicha = {
  id: "atiende" | "cobra" | "habilidades" | "conversaciones";
  titulo: string;
  lineas: LineaDeFicha[];
  /** Aclaración de la sección entera (por ejemplo, que sale del borrador). */
  nota?: string;
};

export type Ficha = {
  nombre: string;
  /** Las dos frases que se leen de un vistazo; `null` si esa parte no se pudo leer. El resto va en `secciones`. */
  resumen: { atiende: string | null; cobra: string | null };
  secciones: SeccionDeFicha[];
  /** Lo que no cuadra entre una cosa y otra, una línea por cosa. Vacío si todo concuerda. */
  revisar: string[];
};

export type EntradaDeFicha = {
  nombre: string;
  /** Conexiones donde el agente atiende; `null` si no se pudieron leer. */
  conexiones: { label: string; atiende: boolean }[] | null;
  /** Catálogo de superpoderes con si el borrador lo tiene encendido; `null` si el agente no los usa o no cargaron. */
  superpoderes: { id: string; titulo: string; activo: boolean }[] | null;
  habilidades: AgentSkill[] | null;
  /** Formas de pago; `null` si el agente no tiene Comercio o no cargaron. */
  formas: FormasDePago | null;
  /** Documentos cargados; `null` si no cargaron. */
  documentos: number | null;
  /** El borrador responde con los documentos; `null` si no se pudo leer el borrador. */
  busquedaEnDocumentos: boolean | null;
  /** Hay cambios guardados en el borrador que los clientes todavía no ven. */
  sinPublicar: boolean;
};

const SUPERPODER_DE_METODO: Partial<Record<Metodo, string>> = {
  pago_en_linea: "pago_en_linea",
  transferencia: "comprobar_transferencia",
};

const ETIQUETA_DE_METODO: Record<Metodo, string> = {
  efectivo_contraentrega: "Contra entrega",
  transferencia: "Transferencia",
  pago_en_linea: "Pago en línea",
};

function plural(n: number, uno: string, varios: string): string {
  return n === 1 ? `1 ${uno}` : `${n} ${varios}`;
}

function seccionAtiende(e: EntradaDeFicha, revisar: string[]): SeccionDeFicha | null {
  if (!e.conexiones) return null;
  if (e.conexiones.length === 0) {
    revisar.push(`${e.nombre} todavía no atiende en ninguna conexión.`);
    return { id: "atiende", titulo: "Dónde atiende", lineas: [{ texto: "Todavía no atiende en ninguna conexión.", estado: "atencion" }] };
  }
  return {
    id: "atiende",
    titulo: "Dónde atiende",
    lineas: e.conexiones.map((c) => ({ texto: c.atiende ? `${c.label} · atendiendo` : `${c.label} · en pausa`, estado: c.atiende ? "ok" : "info" })),
  };
}

function seccionCobra(e: EntradaDeFicha): SeccionDeFicha | null {
  if (!e.formas) return null;
  const lineas = e.formas.forms.map((f): LineaDeFicha => {
    if (f.enabled) {
      // Un tipo que se llama igual que su método («Contra entrega») no aporta nada repetido.
      const propios = f.nombres.filter((n) => n.trim().toLowerCase() !== ETIQUETA_DE_METODO[f.method].toLowerCase());
      const detalle = propios.length > 0 ? `: ${propios.join(", ")}` : "";
      return { texto: `${ETIQUETA_DE_METODO[f.method]} · lo ofrece${detalle}`, estado: "ok" };
    }
    if (f.falta) return { texto: `${ETIQUETA_DE_METODO[f.method]} · no lo ofrece. ${f.falta}`, estado: "info" };
    return { texto: `${ETIQUETA_DE_METODO[f.method]} · no lo ofrece (está apagado para este agente)`, estado: "info" };
  });
  return { id: "cobra", titulo: "Con qué cobra", lineas };
}

function seccionHabilidades(e: EntradaDeFicha, revisar: string[]): SeccionDeFicha | null {
  if (!e.habilidades) return null;
  const lineas = e.habilidades.map((h): LineaDeFicha => {
    const { nombre } = textoDeHabilidad(h.pack_id);
    const estado = estadoDeHabilidad(h);
    if (estado === "sin_agregar") return { texto: `${nombre} · no agregada`, estado: "info" };
    if (estado === "falta_configurar") {
      revisar.push(`${nombre} está agregada pero falta configurarla.`);
      return { texto: `${nombre} · agregada, falta configurarla`, estado: "atencion" };
    }
    if (h.pack_id === CONOCIMIENTO) {
      const docs = e.documentos;
      const detalle = docs === null ? "" : docs === 0 ? ", sin documentos" : `, ${plural(docs, "documento", "documentos")}`;
      if (docs === 0) revisar.push("Conocimiento está agregado pero todavía no hay documentos cargados.");
      if (e.busquedaEnDocumentos === false) revisar.push("Conocimiento está agregado, pero el borrador todavía no responde con los documentos.");
      return { texto: `${nombre} · activa${detalle}`, estado: docs === 0 ? "atencion" : "ok" };
    }
    return { texto: `${nombre} · activa`, estado: "ok" };
  });
  return { id: "habilidades", titulo: "Habilidades agregadas", lineas };
}

function seccionConversaciones(e: EntradaDeFicha): SeccionDeFicha | null {
  if (!e.superpoderes || e.superpoderes.length === 0) return null;
  const lineas = e.superpoderes.map((s): LineaDeFicha => ({ texto: `${s.titulo} · ${s.activo ? "encendida" : "apagada"}`, estado: s.activo ? "ok" : "info" }));
  return {
    id: "conversaciones",
    titulo: "Conversaciones guiadas",
    lineas,
    nota: e.sinPublicar ? "Sale del borrador: hay cambios que tus clientes todavía no ven." : undefined,
  };
}

/** Cruza los pagos con las conversaciones guiadas de pagos: lo que más confunde hoy al dueño. */
function desajustesDePagos(e: EntradaDeFicha, revisar: string[]): void {
  if (!e.formas || !e.superpoderes) return;
  for (const forma of e.formas.forms) {
    const sufijo = SUPERPODER_DE_METODO[forma.method];
    if (!sufijo) continue;
    const poder = e.superpoderes.find((s) => s.id.endsWith(`.${sufijo}`));
    if (!poder) continue;
    const metodo = ETIQUETA_DE_METODO[forma.method];
    if (poder.activo && !forma.enabled) {
      revisar.push(`«${poder.titulo}» está encendida, pero ${e.nombre} no ofrece ${metodo.toLowerCase()}.${forma.falta ? ` ${forma.falta}` : ""}`);
    } else if (!poder.activo && forma.enabled) {
      revisar.push(`${e.nombre} ofrece ${metodo.toLowerCase()}, pero «${poder.titulo}» está apagada.`);
    }
  }
}

function listar(items: string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} y ${items[items.length - 1]}`;
}

/** «Atiende en Chat web y WhatsApp» y «Cobra con contra entrega y transferencia». */
function resumenCorto(e: EntradaDeFicha): Ficha["resumen"] {
  const atendiendo = e.conexiones?.filter((c) => c.atiende).map((c) => c.label) ?? [];
  const atiende = !e.conexiones ? null : atendiendo.length > 0 ? `Atiende en ${listar(atendiendo)}` : "No atiende en ninguna conexión";
  const formas = e.formas?.forms.filter((f) => f.enabled).map((f) => ETIQUETA_DE_METODO[f.method].toLowerCase()) ?? [];
  const cobra = !e.formas ? null : formas.length > 0 ? `Cobra con ${listar(formas)}` : "Todavía no ofrece ninguna forma de pago";
  return { atiende, cobra };
}

export function fichaDeConfiguracion(e: EntradaDeFicha): Ficha {
  const revisar: string[] = [];
  const secciones = [seccionAtiende(e, revisar), seccionCobra(e), seccionHabilidades(e, revisar), seccionConversaciones(e)].filter(
    (s): s is SeccionDeFicha => s !== null,
  );
  desajustesDePagos(e, revisar);
  return { nombre: e.nombre, resumen: resumenCorto(e), secciones, revisar };
}

const MARCA: Record<EstadoDeLinea, string> = { ok: "✓", atencion: "!", info: "–" };

/** La misma ficha como Markdown, para descargarla. `generadoEl` entra de afuera para que la función siga pura. */
export function fichaComoMarkdown(ficha: Ficha, generadoEl: string): string {
  const partes: string[] = [
    `# Configuración de ${ficha.nombre}`,
    "",
    `Resumen generado el ${generadoEl} desde la configuración actual. Puede incluir cambios que tus clientes todavía no ven.`,
  ];
  if (ficha.revisar.length > 0) {
    partes.push("", "## Para revisar", "", ...ficha.revisar.map((r) => `- ${r}`));
  }
  for (const s of ficha.secciones) {
    partes.push("", `## ${s.titulo}`, "");
    if (s.nota) partes.push(`_${s.nota}_`, "");
    partes.push(...s.lineas.map((l) => `- ${MARCA[l.estado]} ${l.texto}`));
  }
  return `${partes.join("\n")}\n`;
}

export function nombreDeArchivoDeFicha(nombre: string): string {
  const limpio = nombre
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `configuracion-${limpio || "agente"}.md`;
}
