/**
 * Carga de datos al crear un agente (SPEC-45): lógica pura del paso «Datos» y de «Lo cargado» del asistente.
 * La precarga vive en el navegador (ADR-0194, ADR-0180 §3): el CSV o las fotos se convierten en filas que el
 * dueño corrige, y solo al confirmar viajan a la API, que las vuelve a validar. Las llamadas van al BFF
 * `/api/agentes/{id}/…`.
 */
import type {
  CotizacionFotos,
  EstadoImportacion,
  FilaDeFoto,
  ImportacionHecha,
  MapeoPropuesto,
  PlantillaImportacion,
  RegistroDePrueba,
  VistaPreviaImportacion,
} from "@/lib/api/types";
import type { Respuesta } from "@/lib/datos-de-prueba";
import { esLimiteDePlan } from "@/lib/plan-limite";
import { quoted, localized, t } from "@/lib/i18n";

/** Columna interna de la foto del producto: la llena el flujo de fotos y no se edita como texto. */
export const COLUMNA_FOTO = "imagen";
/** Fotos por tanda: con más, la cotización deja de ser legible y la espera se alarga. */
export const MAX_FOTOS = 30;
export const TIPOS_DE_FOTO = ["image/png", "image/jpeg", "image/webp"];
export const MAX_BYTES_FOTO = 5 * 1024 * 1024;

/** Una fila de la precarga: lo que se confirmará, más lo que solo sirve para mostrarla. */
export type FilaEditable = {
  /** Número de fila: la del archivo, o un consecutivo para las fotos. */
  fila: number;
  valores: Record<string, string>;
  /** Columnas que propuso la IA (se marcan «IA» hasta que el dueño las toque). */
  inferidas: string[];
  /** Miniatura de la foto, si la fila salió de una. */
  imagenUrl?: string | null;
};

/** Columnas que el dueño ve y edita, en el orden de la plantilla (sin la interna de la foto). */
export function columnasVisibles(plantilla: Pick<PlantillaImportacion, "columnas">): string[] {
  return plantilla.columnas.map((c) => c.nombre).filter((n) => n !== COLUMNA_FOTO);
}

/** Filas de la precarga a partir del mapeo propuesto: lo que llegó por una columna de la IA queda marcado. */
export function filasDesdeMapeo(m: Pick<MapeoPropuesto, "mapeo" | "filas">): FilaEditable[] {
  const deIa = m.mapeo.filter((a) => a.origen === "ia" && a.columna).map((a) => a.columna as string);
  return m.filas.map((f) => ({
    fila: f.fila,
    valores: { ...(f.valores as Record<string, string>) },
    inferidas: deIa.filter((c) => (f.valores as Record<string, string>)[c]),
  }));
}

/** Fila de la precarga a partir de una foto: todo lo que se ve en la foto lo infirió la IA. */
export function filaDesdeFoto(f: FilaDeFoto, numero: number): FilaEditable {
  const valores = { ...(f.valores as Record<string, string>) };
  return {
    fila: numero,
    valores,
    inferidas: Object.keys(valores).filter((c) => c !== COLUMNA_FOTO && valores[c]),
    imagenUrl: f.image_url,
  };
}

/** Cambia una celda: deja de estar marcada «IA» porque ya la decidió el dueño. */
export function editarCelda(filas: FilaEditable[], fila: number, columna: string, valor: string): FilaEditable[] {
  return filas.map((f) =>
    f.fila === fila
      ? { ...f, valores: { ...f.valores, [columna]: valor }, inferidas: f.inferidas.filter((c) => c !== columna) }
      : f,
  );
}

export function quitarFila(filas: FilaEditable[], fila: number): FilaEditable[] {
  return filas.filter((f) => f.fila !== fila);
}

/** Siguiente número libre para una fila nueva (las fotos se agregan a lo que ya haya). */
export function siguienteNumero(filas: FilaEditable[]): number {
  return filas.reduce((n, f) => Math.max(n, f.fila), 1) + 1;
}

/** Cuerpo de `…/importar-datos/filas` y `…/filas/validar`: solo número de fila y textos. */
export function cuerpoDePrecarga(filas: FilaEditable[], soloValidas = false) {
  return { filas: filas.map((f) => ({ fila: f.fila, valores: f.valores })), solo_validas: soloValidas };
}

/** Errores de la vista previa agrupados por fila, para pintarlos junto a la celda. */
export function erroresPorFila(v: Pick<VistaPreviaImportacion, "errores"> | null): Map<number, { columna: string | null; mensaje: string }[]> {
  const m = new Map<number, { columna: string | null; mensaje: string }[]>();
  for (const e of v?.errores ?? []) {
    const lista = m.get(e.fila) ?? [];
    lista.push({ columna: e.columna ?? null, mensaje: e.mensaje });
    m.set(e.fila, lista);
  }
  return m;
}

/** «Ninguna columna necesitó IA» / «La IA propuso 2 columnas: revisa lo marcado». */
export function avisoDeIa(m: Pick<MapeoPropuesto, "mapeo" | "ia">): string | null {
  const deIa = m.mapeo.filter((a) => a.origen === "ia" && a.columna).length;
  if (m.ia.motivo_fallo) {
    return t("The AI couldn't help with some columns: they were left unassigned and won't be imported.");
  }
  if (deIa === 0) return null;
  return deIa === 1 ? t("The AI suggested {deIa} column: check what's marked “AI” before confirming.", { deIa }) : t("The AI suggested {deIa} columns: check what's marked “AI” before confirming.", { deIa });
}

function creditos(n: number): string {
  return n === 1 ? t("{n} credit", { n }) : t("{n} credits", { n });
}

/** Texto de la cotización de una tanda de fotos. */
export function textoDeCotizacion(c: CotizacionFotos): string {
  const que = c.fotos === 1 ? t("Recognizing {fotos} photo costs {creditos}", { fotos: c.fotos, creditos: creditos(c.creditos) }) : t("Recognizing {fotos} photos costs {creditos}", { fotos: c.fotos, creditos: creditos(c.creditos) });
  const llave = c.llave_propia ? ` (${t("you use your own vision key: only platform usage is charged")})` : "";
  if (c.limite === null || c.limite === undefined) return `${que}${llave}.`;
  const disponible = c.disponible ?? Math.max(0, c.limite - c.usado);
  return t("{que}{llave}. You have {creditos} left this month.", { que, llave, creditos: creditos(disponible) });
}

/** Cómo se nombra lo importado con cada plantilla (singular, plural). */
const LO_IMPORTADO: Record<string, [string, string]> = localized(() => ({
  productos: [t("product imported"), t("products imported")],
  tipos_de_cita: [t("appointment type imported"), t("appointment types imported")],
  clientes_y_prestamos: [t("customer imported"), t("customers imported")],
  planes: [t("plan imported"), t("plans imported")],
}));

/** «Listo: 3 productos importados; 1 ya existía.» (o clientes, tipos de cita o planes, según la plantilla). */
export function resumenDeImportacionDelCatalogo(
  h: Pick<ImportacionHecha, "creadas" | "existentes"> & { plantilla?: string },
): string {
  const [uno, varios] = LO_IMPORTADO[h.plantilla ?? "productos"] ?? [t("record imported"), t("records imported")];
  const partes = [t("Done: {creadas} {uno}", { creadas: h.creadas, uno: h.creadas === 1 ? uno : varios })];
  if (h.existentes > 0) partes.push(h.existentes === 1 ? t("{existentes} already existed", { existentes: h.existentes }) : t("{existentes} already existed||existian", { existentes: h.existentes }));
  return `${partes.join("; ")}.`;
}

/** Lo cargado en producción (sin la API de registros, que es solo de test): la lista sale de las filas confirmadas. */
export function registrosDesdeFilas(filas: FilaEditable[], plantilla = "productos"): RegistroDePrueba[] {
  const { tipo, detalle } = LO_CARGADO[plantilla] ?? { tipo: "registro", detalle: [] };
  return filas
    .filter((f) => (f.valores.nombre ?? "").trim())
    .map((f) => ({
      tipo,
      nombre: [f.valores.nombre, f.valores.apellido].filter((x) => x && x.trim()).join(" ").trim(),
      detalle: detalle.map((c) => f.valores[c]).filter((x) => x && x.trim()).join(" · ") || null,
      origen: "importacion",
    }));
}

/** El `tipo` de cada fila importada y las columnas que van en su detalle, por plantilla. */
const LO_CARGADO: Record<string, { tipo: string; detalle: string[] }> = {
  productos: { tipo: "producto", detalle: ["precio", "categoria"] },
  tipos_de_cita: { tipo: "tipo", detalle: ["duracion_minutos"] },
  clientes_y_prestamos: { tipo: "cliente", detalle: ["cartera"] },
  planes: { tipo: "plan", detalle: ["precio"] },
};

/** Frases para probar el agente con lo que se cargó (como mucho 4, sin repetir). */
export function sugerenciasDePrueba(registros: Pick<RegistroDePrueba, "tipo" | "nombre">[]): string[] {
  const frases: string[] = [];
  const de = (tipo: string) => registros.filter((r) => r.tipo === tipo).map((r) => r.nombre);
  const [p1, p2] = de("producto");
  if (p1) frases.push(t("Do you have {p1}?", { p1 }));
  if (p2) frases.push(t("How much is {p2}?", { p2 }));
  if (p1 && !p2) frases.push(t("How much is {p1}?", { p1 }));
  const [t1] = de("tipo");
  if (t1) frases.push(t("I want to book {t1} for tomorrow", { t1 }));
  const [c1] = de("cliente");
  if (c1) frases.push(t("Hi, I'm {c1}. How much do I owe?", { c1 }));
  const [pl] = de("plan");
  if (pl) frases.push(t("What does the {pl} plan include?", { pl }));
  return [...new Set(frases)].slice(0, 4);
}

async function leer<T>(res: Response): Promise<Respuesta<T>> {
  const json = (await res.json().catch(() => null)) as (T & { error?: unknown; code?: unknown }) | null;
  if (!res.ok) {
    return {
      ok: false,
      status: res.status,
      error: json && typeof json.error === "string" ? json.error : t("Couldn't complete the action."),
      ...(json && typeof json.code === "string" ? { code: json.code } : {}),
    };
  }
  return { ok: true, data: json as T };
}

async function llamar<T>(url: string, init?: RequestInit): Promise<Respuesta<T>> {
  try {
    return await leer<T>(await fetch(url, init));
  } catch {
    return { ok: false, error: t("No connection to the server."), status: 0 };
  }
}

export function leerJson<T>(url: string): Promise<Respuesta<T>> {
  return llamar<T>(url);
}

export function mapearArchivo(agenteId: string, archivo: File): Promise<Respuesta<MapeoPropuesto>> {
  const cuerpo = new FormData();
  cuerpo.set("archivo", archivo, archivo.name);
  return llamar(`/api/agents/${agenteId}/import-data/map`, { method: "POST", body: cuerpo });
}

export function enviarPrecarga<T extends VistaPreviaImportacion | ImportacionHecha>(
  agenteId: string,
  paso: "validar" | "importar",
  filas: FilaEditable[],
  soloValidas = false,
): Promise<Respuesta<T>> {
  const ruta = paso === "validar" ? "import-data/rows/validate" : "import-data/rows";
  return llamar(`/api/agents/${agenteId}/${ruta}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(cuerpoDePrecarga(filas, soloValidas)),
  });
}

/** Retira lo importado para el agente (lo generado y lo creado a mano no cambian). */
export function borrarImportacion(agenteId: string): Promise<Respuesta<unknown>> {
  return llamar(`/api/agents/${agenteId}/import-data`, { method: "DELETE" });
}

export function cotizarFotos(agenteId: string, fotos: number): Promise<Respuesta<CotizacionFotos>> {
  return llamar(`/api/agents/${agenteId}/import-data/photos/quote?fotos=${fotos}`);
}

export function subirFoto(agenteId: string, foto: File): Promise<Respuesta<FilaDeFoto>> {
  const cuerpo = new FormData();
  cuerpo.set("archivo", foto, foto.name);
  return llamar(`/api/agents/${agenteId}/import-data/photos`, { method: "POST", body: cuerpo });
}

/**
 * Reconoce una tanda de fotos una por una y suma cada fila a la precarga (HU-COM-20). Si se acaba el crédito para
 * sin perder lo reconocido; si una foto falla por otra razón, sigue con las demás. `alAvanzar` avisa cada fila.
 */
export async function reconocerFotos(
  agenteId: string,
  fotos: readonly File[],
  filas: FilaEditable[],
  alAvanzar: (filas: FilaEditable[], hechas: number) => void,
): Promise<{ filas: FilaEditable[]; hechas: number; error: string | null }> {
  let actuales = filas;
  let hechas = 0;
  let error: string | null = null;
  for (const foto of fotos) {
    const r = await subirFoto(agenteId, foto);
    if (!r.ok) {
      const sinCredito = esLimiteDePlan(r.code) || r.code === "plan_limit_creditos";
      error = sinCredito
        ? t("You don't have enough credit left this month: {hechas} of {length} photos were recognized. You can confirm the ones already done.", { hechas, length: fotos.length })
        : `${quoted(foto.name)}: ${r.error}`;
      if (sinCredito) break;
      continue;
    }
    actuales = [...actuales, filaDesdeFoto(r.data, siguienteNumero(actuales))];
    hechas += 1;
    alAvanzar(actuales, hechas);
  }
  return { filas: actuales, hechas, error };
}

/**
 * Primer agente que importa productos (su plantilla de importación es `productos`), con esa plantilla; `null` si
 * ninguno. Las rutas de importación son por agente, pero el catálogo es del negocio (SPEC-45).
 */
export async function agenteQueImportaProductos(
  agentes: string[],
): Promise<{ agenteId: string; plantilla: PlantillaImportacion } | null> {
  for (const agenteId of agentes) {
    const r = await leerJson<EstadoImportacion>(`/api/agents/${agenteId}/import-data`);
    if (r.ok && r.data.disponible && r.data.plantilla?.id === "productos") return { agenteId, plantilla: r.data.plantilla };
  }
  return null;
}
