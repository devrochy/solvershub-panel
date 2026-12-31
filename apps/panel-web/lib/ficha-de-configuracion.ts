import type { AgentSkill } from "@/lib/api/types";
import type { FormasDePago, Metodo } from "@/lib/formas-de-pago";
import { CONOCIMIENTO, estadoDeHabilidad, textoDeHabilidad } from "@/lib/habilidades-del-agente";
import { joinList, localized, t } from "@/lib/i18n";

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

const ETIQUETA_DE_METODO: Record<Metodo, string> = localized(() => ({
  efectivo_contraentrega: t("Cash on delivery"),
  transferencia: t("Bank transfer"),
  pago_en_linea: t("Online payment"),
}));

function plural(n: number, uno: string, varios: string): string {
  return n === 1 ? `1 ${uno}` : `${n} ${varios}`;
}

function seccionAtiende(e: EntradaDeFicha, revisar: string[]): SeccionDeFicha | null {
  if (!e.conexiones) return null;
  if (e.conexiones.length === 0) {
    revisar.push(t("{nombre} doesn't serve any connection yet.", { nombre: e.nombre }));
    return { id: "atiende", titulo: t("Where it serves"), lineas: [{ texto: t("It doesn't serve any connection yet."), estado: "atencion" }] };
  }
  return {
    id: "atiende",
    titulo: t("Where it serves"),
    lineas: e.conexiones.map((c) => ({ texto: c.atiende ? t("{label} · replying", { label: c.label }) : t("{label} · paused", { label: c.label }), estado: c.atiende ? "ok" : "info" })),
  };
}

function seccionCobra(e: EntradaDeFicha): SeccionDeFicha | null {
  if (!e.formas) return null;
  const lineas = e.formas.forms.map((f): LineaDeFicha => {
    if (f.enabled) {
      // Un tipo que se llama igual que su método («Contra entrega») no aporta nada repetido.
      const propios = f.nombres.filter((n) => n.trim().toLowerCase() !== ETIQUETA_DE_METODO[f.method].toLowerCase());
      const detalle = propios.length > 0 ? `: ${propios.join(", ")}` : "";
      return { texto: t("{ETIQUETA_DE_METODO} · offered{detalle}", { ETIQUETA_DE_METODO: ETIQUETA_DE_METODO[f.method], detalle }), estado: "ok" };
    }
    if (f.falta) return { texto: t("{ETIQUETA_DE_METODO} · not offered. {falta}", { ETIQUETA_DE_METODO: ETIQUETA_DE_METODO[f.method], falta: f.falta }), estado: "info" };
    return { texto: t("{ETIQUETA_DE_METODO} · not offered (it's turned off for this agent)", { ETIQUETA_DE_METODO: ETIQUETA_DE_METODO[f.method] }), estado: "info" };
  });
  return { id: "cobra", titulo: t("How it collects payment"), lineas };
}

function seccionHabilidades(e: EntradaDeFicha, revisar: string[]): SeccionDeFicha | null {
  if (!e.habilidades) return null;
  const lineas = e.habilidades.map((h): LineaDeFicha => {
    const { nombre } = textoDeHabilidad(h.pack_id);
    const estado = estadoDeHabilidad(h);
    if (estado === "sin_agregar") return { texto: t("{nombre} · not added", { nombre }), estado: "info" };
    if (estado === "falta_configurar") {
      revisar.push(t("{nombre} is added but needs setup.", { nombre }));
      return { texto: t("{nombre} · added, needs setup", { nombre }), estado: "atencion" };
    }
    if (h.pack_id === CONOCIMIENTO) {
      const docs = e.documentos;
      const detalle = docs === null ? "" : docs === 0 ? `, ${t("no documents")}` : `, ${plural(docs, t("document"), t("documents"))}`;
      if (docs === 0) revisar.push(t("Knowledge is added but no documents have been uploaded yet."));
      if (e.busquedaEnDocumentos === false) revisar.push(t("Knowledge is added, but the draft doesn't reply using the documents yet."));
      return { texto: t("{nombre} · active{detalle}", { nombre, detalle }), estado: docs === 0 ? "atencion" : "ok" };
    }
    return { texto: t("{nombre} · active", { nombre }), estado: "ok" };
  });
  return { id: "habilidades", titulo: t("Added skills"), lineas };
}

function seccionConversaciones(e: EntradaDeFicha): SeccionDeFicha | null {
  if (!e.superpoderes || e.superpoderes.length === 0) return null;
  const lineas = e.superpoderes.map((s): LineaDeFicha => ({ texto: s.activo ? t("{titulo} · on", { titulo: s.titulo }) : t("{titulo} · off", { titulo: s.titulo }), estado: s.activo ? "ok" : "info" }));
  return {
    id: "conversaciones",
    titulo: t("Guided conversations"),
    lineas,
    nota: e.sinPublicar ? t("Comes from the draft: there are changes your customers don't see yet.") : undefined,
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
      revisar.push(t("“{titulo}” is on, but {nombre} doesn't offer {metodo}.{value}", { titulo: poder.titulo, nombre: e.nombre, metodo: metodo.toLowerCase(), value: forma.falta ? ` ${forma.falta}` : "" }));
    } else if (!poder.activo && forma.enabled) {
      revisar.push(t("{nombre} offers {metodo}, but “{titulo}” is off.", { nombre: e.nombre, metodo: metodo.toLowerCase(), titulo: poder.titulo }));
    }
  }
}

function listar(items: string[]): string {
  if (items.length <= 1) return items.join("");
  return joinList(items);
}

/** «Atiende en Chat web y WhatsApp» y «Cobra con contra entrega y transferencia». */
function resumenCorto(e: EntradaDeFicha): Ficha["resumen"] {
  const atendiendo = e.conexiones?.filter((c) => c.atiende).map((c) => c.label) ?? [];
  const atiende = !e.conexiones ? null : atendiendo.length > 0 ? t("Serves {listar}", { listar: listar(atendiendo) }) : t("Doesn't serve any connection");
  const formas = e.formas?.forms.filter((f) => f.enabled).map((f) => ETIQUETA_DE_METODO[f.method].toLowerCase()) ?? [];
  const cobra = !e.formas ? null : formas.length > 0 ? t("Collects with {listar}", { listar: listar(formas) }) : t("Doesn't offer any payment method yet");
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
    t("# {nombre} settings", { nombre: ficha.nombre }),
    "",
    t("Summary generated on {generadoEl} from the current settings. It may include changes your customers don't see yet.", { generadoEl }),
  ];
  if (ficha.revisar.length > 0) {
    partes.push("", `## ${t("To review")}`, "", ...ficha.revisar.map((r) => `- ${r}`));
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
