/**
 * Reportes de clientes (SPEC-54, ADR-0213, HU-FB-05): las reglas del formulario «Reportar un problema» y de
 * «Mis reportes» que no dependen de React. Los límites de los adjuntos vienen de `GET /feedback/catalogo`; los
 * de título y descripción son los del backend (3–120 y 10–2000).
 */
import type { FeedbackCatalogo, FeedbackLimites, FeedbackOpcion, FeedbackReporteResumen } from "@/lib/api/types";
import { formatNumber } from "@/lib/format";
import { seccionLabel } from "@/lib/labels";
import { itemDeRuta } from "@/lib/shell/sesion";
import { localized, t as i18nT } from "@/lib/i18n";

export type TipoDeReporte = FeedbackReporteResumen["tipo"];
export type EstadoDeReporte = FeedbackReporteResumen["estado"];
export type MotivoDeRechazo = NonNullable<FeedbackReporteResumen["motivo_codigo"]>;

export const TITULO_MIN = 3;
export const TITULO_MAX = 120;
export const DESCRIPCION_MIN = 10;
export const DESCRIPCION_MAX = 2000;

/** El menú del avatar lo emite y el host del formulario, montado una vez en el layout, lo escucha. */
export const EVENTO_REPORTAR = "sh:reportar-problema";

/** Texto con el que puede abrirse el formulario. La persona lo revisa y lo envía: nunca sale solo. */
export type ReporteInicial = { titulo: string; descripcion: string };

/** Abre «Reportar un problema», vacío o con un texto inicial (el chat de ayuda lleva la pregunta). */
export function abrirReporte(inicial?: ReporteInicial): void {
  window.dispatchEvent(new CustomEvent<ReporteInicial | undefined>(EVENTO_REPORTAR, { detail: inicial }));
}

export const ESTADOS_DE_REPORTE: Record<EstadoDeReporte, { label: string; variant: "neutral" | "accent" | "success" | "danger" }> = localized(() => ({
  recibido: { label: i18nT("Received"), variant: "neutral" },
  en_revision: { label: i18nT("In review"), variant: "accent" },
  aprobado: { label: i18nT("Approved"), variant: "success" },
  rechazado: { label: i18nT("Rejected||rechazado"), variant: "danger" },
}));

export const TIPOS_DE_REPORTE: Record<TipoDeReporte, string> = localized(() => ({ error: "Error", mejora: i18nT("Improvement"), idea: "Idea" }));

/** Ayuda de cada tipo en el formulario: qué esperamos leer. */
export const AYUDA_DEL_TIPO: Record<TipoDeReporte, string> = localized(() => ({
  error: i18nT("Something isn't working as it should."),
  mejora: i18nT("Something that already exists and could be better."),
  idea: i18nT("Something that doesn't exist yet."),
}));

export const MOTIVOS_DE_RECHAZO: Record<MotivoDeRechazo, string> = localized(() => ({
  duplicado: i18nT("Already reported"),
  no_reproducible: i18nT("We couldn't reproduce it"),
  fuera_de_alcance: i18nT("Outside what SolversHub does"),
  informacion_insuficiente: i18nT("Information was missing"),
  otro: i18nT("Other reason"),
}));

/** Clave de idempotencia de un envío: una por apertura del formulario, la misma en sus reintentos. */
export function claveDeEnvio(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  return `fb-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

/** «Cobranza · Clientes» y no solo «Clientes»: una sección de un pack lleva el pack delante. */
function etiquetaDeArea(clave: string): string {
  const etiqueta = seccionLabel(clave);
  const pack = /^(pack_[a-z]+):/.exec(clave)?.[1];
  if (!pack) return etiqueta;
  const nombre = seccionLabel(pack);
  return etiqueta.includes(" · ") || etiqueta === nombre ? etiqueta : `${nombre} · ${etiqueta}`;
}

/**
 * Las áreas del catálogo con el nombre que usa el panel (el del menú: «Resumen», «Habilidades»), en orden
 * alfabético y con «Otra» al final. La API da la clave de permiso, a veces sin etiqueta propia.
 */
export function areasDelCatalogo(catalogo: Pick<FeedbackCatalogo, "areas">): FeedbackOpcion[] {
  const otra = catalogo.areas.filter((a) => a.clave === "otra");
  const resto = catalogo.areas
    .filter((a) => a.clave !== "otra")
    .map((a) => ({ clave: a.clave, etiqueta: etiquetaDeArea(a.clave) }))
    // «Suscripciones» llegaba como módulo y como sección: queda una, la del menú (la que se preselecciona).
    .filter((a, _, todas) => a.clave.includes(":") || !todas.some((b) => b.clave.startsWith(`${a.clave}:`) && b.etiqueta === a.etiqueta))
    .sort((a, b) => a.etiqueta.localeCompare(b.etiqueta, "es"));
  return [...resto, ...otra.map((a) => ({ clave: a.clave, etiqueta: a.etiqueta || i18nT("Other||otra") }))];
}

/** El área que se preselecciona: la sección del menú donde está la persona, si el catálogo la tiene. */
export function areaDeLaRuta(pathname: string, areas: { clave: string }[]): string {
  const seccion = itemDeRuta(pathname)?.section;
  return seccion && areas.some((a) => a.clave === seccion) ? seccion : "";
}

export function megas(bytes: number): string {
  const mb = bytes / 1024 / 1024;
  return `${Number.isInteger(mb) ? mb : mb.toFixed(1).replace(".", ",")} MB`;
}

export function tamanoDeArchivo(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return megas(bytes);
}

/** Texto de la zona de adjuntos con los límites del catálogo. */
export function ayudaDeAdjuntos(limites: FeedbackLimites): string {
  const pdf = limites.mimetypes.includes("application/pdf");
  return pdf ? i18nT("Images or PDF: up to {max_adjuntos}, {megas} each and {megas2} in total.", { max_adjuntos: limites.max_adjuntos, megas: megas(limites.max_bytes_por_archivo), megas2: megas(limites.max_bytes_total) }) : i18nT("Images: up to {max_adjuntos}, {megas} each and {megas2} in total.", { max_adjuntos: limites.max_adjuntos, megas: megas(limites.max_bytes_por_archivo), megas2: megas(limites.max_bytes_total) });
}

/**
 * Suma los archivos nuevos a los ya elegidos sin pasar los topes del catálogo (cantidad y total). Lo que no
 * cabe o ya estaba (mismo nombre, tamaño y fecha) se devuelve como aviso: así el envío no choca con un 413.
 */
export function sumarAdjuntos(
  actuales: File[],
  nuevos: File[],
  limites: FeedbackLimites,
): { archivos: File[]; avisos: string[] } {
  const archivos = [...actuales];
  const avisos: string[] = [];
  const igual = (a: File, b: File) => a.name === b.name && a.size === b.size && a.lastModified === b.lastModified;
  for (const archivo of nuevos) {
    const nombre = archivo.name || "archivo";
    if (archivos.some((a) => igual(a, archivo))) {
      avisos.push(i18nT("“{nombre}” is already attached.", { nombre }));
    } else if (archivos.length >= limites.max_adjuntos) {
      avisos.push(i18nT("You can attach up to {max_adjuntos} files.", { max_adjuntos: limites.max_adjuntos }));
    } else if (archivos.reduce((t, a) => t + a.size, 0) + archivo.size > limites.max_bytes_total) {
      avisos.push(i18nT("“{nombre}” doesn't fit: attachments add up to more than {megas}.", { nombre, megas: megas(limites.max_bytes_total) }));
    } else {
      archivos.push(archivo);
    }
  }
  return { archivos, avisos: [...new Set(avisos)] };
}

export type CamposDelReporte = { tipo: string; area: string; titulo: string; descripcion: string };
export type ErroresDelReporte = Partial<Record<keyof CamposDelReporte, string>>;

/** Las mismas reglas que el backend, para avisar antes de enviar. */
export function validarReporte(campos: CamposDelReporte): ErroresDelReporte {
  const errores: ErroresDelReporte = {};
  if (!campos.tipo) errores.tipo = i18nT("Choose whether it's an error, an improvement or an idea.");
  if (!campos.area) errores.area = i18nT("Choose which part of the panel it happens in.");
  const titulo = campos.titulo.trim().length;
  if (titulo < TITULO_MIN) errores.titulo = i18nT("Write a title of at least {TITULO_MIN} characters.", { TITULO_MIN });
  else if (titulo > TITULO_MAX) errores.titulo = i18nT("The title allows up to {TITULO_MAX} characters.", { TITULO_MAX });
  const descripcion = campos.descripcion.trim().length;
  if (descripcion < DESCRIPCION_MIN) errores.descripcion = i18nT("Tell us a bit more: at least {DESCRIPCION_MIN} characters.", { DESCRIPCION_MIN });
  else if (descripcion > DESCRIPCION_MAX) errores.descripcion = i18nT("The description allows up to {DESCRIPCION_MAX} characters.", { DESCRIPCION_MAX });
  return errores;
}

/** Campo del formulario al que apunta cada código de validación del backend. */
const CAMPO_DEL_CODIGO: Record<string, keyof CamposDelReporte> = {
  tipo_invalido: "tipo",
  area_invalida: "area",
  titulo_invalido: "titulo",
  descripcion_invalida: "descripcion",
};

export function campoDelError(code: string | undefined): keyof CamposDelReporte | null {
  return code ? (CAMPO_DEL_CODIGO[code] ?? null) : null;
}

function enMinutos(segundos: number): string {
  if (segundos < 90) return i18nT("in a minute");
  const minutos = Math.ceil(segundos / 60);
  if (minutos < 90) return i18nT("in {minutos} minutes", { minutos });
  const horas = Math.round(minutos / 60);
  return horas === 1 ? i18nT("in an hour") : i18nT("in {horas} hours", { horas });
}

/**
 * Mensaje de un envío fallido (422, 413, 429, 503…): qué pasó y cómo seguir. Los códigos conocidos llevan
 * texto propio; si no, el mensaje de la API y, sin él, uno por estado.
 */
export function mensajeDeEnvio(
  status: number,
  cuerpo: { error?: string; code?: string } | null,
  reintentarEnSegundos: number | null = null,
): string {
  const espera = reintentarEnSegundos && reintentarEnSegundos > 0 ? ` ${i18nT("Try again {enMinutos}.", { enMinutos: enMinutos(reintentarEnSegundos) })}` : "";
  switch (cuerpo?.code) {
    case "adjunto_invalido":
      return i18nT("One of the attachments isn't a valid image or PDF. Remove it and send again.");
    case "adjunto_repetido":
      return i18nT("You attached the same file twice. Remove one and send again.");
    case "demasiados_adjuntos":
      return i18nT("That's too many attachments. Remove some and send again.");
    case "adjunto_muy_grande":
      return i18nT("One of the attachments is too large. Remove it or send a smaller screenshot.");
    case "adjuntos_muy_grandes":
      return i18nT("The attachments are too large in total. Remove some and send again.");
    case "demasiados_reportes":
      return i18nT("You sent several reports in a row.{espera}", { espera: espera || ` ${i18nT("Try again in a while.")}` });
    case "demasiados_reportes_del_negocio":
      return i18nT("Your business has already sent many reports today.{espera}", { espera: espera || ` ${i18nT("Try again tomorrow.")}` });
    case "almacenamiento_no_disponible":
      return i18nT("We couldn't save the attachments and nothing was sent.{espera}", { espera: espera || ` ${i18nT("Try again in a moment.")}` });
    case "idempotency_key_en_uso":
      return i18nT("This form was already used from another account. Close it and open it again.");
  }
  if (status === 413) return i18nT("The attachments are too large. Remove some and send again.");
  if (status === 429) return i18nT("You sent several reports in a row.{espera}", { espera: espera || ` ${i18nT("Try again in a while.")}` });
  if (cuerpo?.error) return cuerpo.error;
  if (status === 422) return i18nT("Check the report details and send again.");
  return i18nT("We couldn't send the report. Try again.");
}

/** `Retry-After` en segundos (solo la forma numérica, la que manda la API). */
export function segundosDeEspera(valor: string | null): number | null {
  if (!valor || !/^\d+$/.test(valor.trim())) return null;
  return Number(valor.trim());
}

/** «Ya lo habían reportado»: la etiqueta «Duplicado» sin enlace (el cliente nunca sabe a qué reporte apunta). */
export function esDuplicado(reporte: Pick<FeedbackReporteResumen, "estado" | "motivo_codigo">): boolean {
  return reporte.estado === "rechazado" && reporte.motivo_codigo === "duplicado";
}

/** «+5.000 créditos» si se aprobó; si no, una raya. */
export function creditosDelReporte(reporte: Pick<FeedbackReporteResumen, "estado" | "creditos_otorgados">): string {
  return reporte.estado === "aprobado" && reporte.creditos_otorgados ? `+${i18nT("{number} credits", { number: formatNumber(reporte.creditos_otorgados) })}` : "—";
}

/** Query del listado: solo las claves y valores que la API conoce. */
export function queryDeReportes(params: { alcance?: string | null; estado?: string | null; cursor?: string | null }): string {
  const qs = new URLSearchParams();
  if (params.alcance === "negocio") qs.set("alcance", "negocio");
  if (params.estado && Object.hasOwn(ESTADOS_DE_REPORTE, params.estado)) qs.set("estado", params.estado);
  if (params.cursor && params.cursor.length <= 200) qs.set("cursor", params.cursor);
  const texto = qs.toString();
  return texto ? `?${texto}` : "";
}
