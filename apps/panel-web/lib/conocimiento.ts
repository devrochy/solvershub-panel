/**
 * Conocimiento del agente (HU-AOS-49, ADR-0145): lógica pura de la pestaña «Conocimiento» de la
 * ficha y de la sección del editor. Estados de los documentos, motivos de falla, tipos de archivo
 * admitidos y lo que el borrador del agente tiene que declarar para usar sus documentos.
 */
import type { KnowledgeDocument } from "@/lib/api/types";
import { localeTag, localized, localizedList, t as texto } from "@/lib/i18n";

export type EstadoDeDocumento = KnowledgeDocument["estado"];
type Tono = "neutral" | "info" | "success" | "warning" | "danger";

const ESTADOS: Record<string, { label: string; tono: Tono }> = localized(() => ({
  pendiente: { label: texto("Queued"), tono: "neutral" },
  procesando: { label: texto("Processing"), tono: "info" },
  listo: { label: texto("Done"), tono: "success" },
  fallido: { label: texto("Couldn't be read"), tono: "danger" },
}));

export function estadoDeDocumento(estado: string): { label: string; tono: Tono } {
  return ESTADOS[estado] ?? { label: texto("Other status"), tono: "neutral" };
}

const MOTIVOS: Record<string, string> = localized(() => ({
  sin_texto: texto("There's no text to read (is it a scanned PDF?). Upload it as a PDF with text or as a DOCX."),
  muy_grande: texto("It's too long: over 300 pages or 2,000 chunks. Split it into parts."),
  formato: texto("The file is damaged or isn't the type it claims to be. Upload a PDF, DOCX, TXT or Markdown."),
  formato_no_soportado: texto("We can't read this file type. Upload a PDF, DOCX, TXT or Markdown."),
  limite_plan: texto("Your plan doesn't allow more documents."),
  proveedor: texto("The service that reads documents didn't respond. Read it again in a few minutes."),
  interno: texto("Something went wrong while processing it. Try again; if it keeps happening, let us know."),
}));

export function motivoDeFalla(codigo: string | null | undefined): string | null {
  if (!codigo) return null;
  return MOTIVOS[codigo] ?? texto("Couldn't be processed. Try again.");
}

/** Mientras haya documentos en cola o procesando, la pestaña se refresca sola. */
export function hayEnProceso(documentos: Pick<KnowledgeDocument, "estado">[]): boolean {
  return documentos.some((d) => d.estado === "pendiente" || d.estado === "procesando");
}

export const INTERVALO_DE_REVISION_MS = 4_000;
export const MAX_BYTES = 20 * 1024 * 1024;

/**
 * Tipos admitidos: los MIME que mandan los navegadores más los genéricos que usan para `.md`
 * (vacío u `octet-stream`). La API confirma el tipo por el contenido.
 */
export const EXTENSIONES = [".pdf", ".docx", ".txt", ".md"] as const;
const MIME_POR_EXTENSION: Record<string, string> = {
  ".pdf": "application/pdf",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".txt": "text/plain",
  ".md": "text/markdown",
};

export function extensionDe(nombre: string): string {
  const punto = nombre.lastIndexOf(".");
  return punto >= 0 ? nombre.slice(punto).toLowerCase() : "";
}

/** ¿El archivo es de un tipo admitido? Por extensión, que es lo que el dueño ve. */
export function archivoAdmitido(archivo: { name: string }): boolean {
  return (EXTENSIONES as readonly string[]).includes(extensionDe(archivo.name));
}

export const TIPOS_ACEPTADOS = [...EXTENSIONES, ...Object.values(MIME_POR_EXTENSION)];

export function tamanoLegible(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toLocaleString(localeTag(), { maximumFractionDigits: 1 })} MB`;
}

export function detalleDeDocumento(d: Pick<KnowledgeDocument, "paginas" | "num_fragmentos" | "bytes" | "estado">): string {
  const partes = [tamanoLegible(d.bytes)];
  if (d.paginas) partes.push(d.paginas === 1 ? texto("{paginas} page", { paginas: d.paginas }) : texto("{paginas} pages", { paginas: d.paginas }));
  if (d.estado === "listo") partes.push(`${d.num_fragmentos} ${d.num_fragmentos === 1 ? texto("chunk") : texto("chunks")}`);
  return partes.join(" · ");
}

// ------------------------------------------------------------------ borrador del agente
export const TOOL = "buscar_conocimiento";
export const PLAYBOOK = "conocimiento";
export const PACK = "pack_knowledge";

export type ModoDeBusqueda = "hibrida" | "semantica";

export type ConocimientoEnEditor = {
  activo: boolean;
  modo: ModoDeBusqueda;
  fragmentos: number;
  /** null = el umbral calibrado de cada modo (ADR-0145). */
  umbral: number | null;
};

export const FRAGMENTOS_POR_DEFECTO = 4;
export const MAX_FRAGMENTOS = 8;

export const MODOS: { value: ModoDeBusqueda; label: string; description: string }[] = localizedList(() => [
  {
    value: "hibrida",
    label: texto("Hybrid (recommended)"),
    description: texto("Searches by meaning and by exact words: it finds references, names and prices."),
  },
  {
    value: "semantica",
    label: texto("By meaning"),
    description: texto("By meaning only. Useful if your documents use different words from your customers."),
  },
]);

function objeto(valor: unknown): Record<string, unknown> {
  return valor && typeof valor === "object" && !Array.isArray(valor) ? (valor as Record<string, unknown>) : {};
}

function lista(valor: unknown): Record<string, unknown>[] {
  return Array.isArray(valor) ? valor.filter((v) => v && typeof v === "object" && !Array.isArray(v)) : [];
}

/** ¿El contenido del agente declara la búsqueda (la tool habilitada)? */
export function usaConocimiento(contenido: Record<string, unknown>): boolean {
  return lista(contenido.tools).some((t) => t.tool === TOOL && t.enabled !== false);
}

export function conocimientoDesdeContenido(contenido: Record<string, unknown>): ConocimientoEnEditor {
  const bloque = objeto(contenido.knowledge);
  const fragmentos = typeof bloque.topK === "number" ? bloque.topK : FRAGMENTOS_POR_DEFECTO;
  return {
    activo: usaConocimiento(contenido),
    modo: bloque.mode === "semantica" ? "semantica" : "hibrida",
    fragmentos: Math.min(MAX_FRAGMENTOS, Math.max(1, fragmentos)),
    umbral: typeof bloque.minScore === "number" ? bloque.minScore : null,
  };
}

/**
 * Aplica la sección al contenido: con la búsqueda activa, la tool, el playbook del pack y el
 * bloque `knowledge`; sin ella, los quita. El resto de tools y playbooks queda como estaba.
 */
export function aplicarConocimiento(
  contenido: Record<string, unknown>,
  conocimiento: ConocimientoEnEditor,
): Record<string, unknown> {
  const otrasTools = lista(contenido.tools).filter((t) => t.tool !== TOOL);
  const otrosPlaybooks = lista(contenido.playbooks).filter((p) => p.name !== PLAYBOOK);
  const resto = { ...contenido };
  delete resto.knowledge;
  if (!conocimiento.activo) {
    return { ...resto, tools: otrasTools, playbooks: otrosPlaybooks };
  }
  const anterior = lista(contenido.tools).find((t) => t.tool === TOOL);
  const playbookAnterior = lista(contenido.playbooks).find((p) => p.name === PLAYBOOK);
  return {
    ...resto,
    tools: [...otrasTools, { ...(anterior ?? {}), tool: TOOL, enabled: true }],
    playbooks: [
      ...otrosPlaybooks,
      playbookAnterior ?? {
        name: PLAYBOOK,
        description: texto("How to reply using the business's documents"),
        pack: PACK,
      },
    ],
    knowledge: {
      mode: conocimiento.modo,
      topK: conocimiento.fragmentos,
      ...(conocimiento.umbral !== null ? { minScore: conocimiento.umbral } : {}),
    },
  };
}
