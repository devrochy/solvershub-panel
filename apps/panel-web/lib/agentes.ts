import { localeTag, localized, localizedList, t } from "@/lib/i18n";
import { conTildes } from "@/lib/tildes";

/**
 * Mi agente y su data (HU-AOS-47): lógica pura de la sección Agentes. Pestañas, filtros
 * (conexión y período) y textos legibles de lo que devuelve `/admin/agents/*`.
 */

export const PESTANAS = localizedList(() => [
  // AGT-04: lo que hizo (conversaciones, tareas, clientes y registros), lo que sabe (superpoderes y
  // documentos), dónde atiende y cuánto consume. «Probar» es un botón de la cabecera.
  { id: "actividad", label: t("Activity") },
  { id: "sabe", label: t("What it knows") },
  { id: "atiende", label: t("Where it serves") },
  { id: "consumo", label: t("Usage") },
  // SPEC-53 (HU-AOS-105): pruebas con clientes simulados. Solo en un especialista activo y con la bandera encendida.
  { id: "pruebas", label: t("Tests") },
] as const);

export type Pestana = (typeof PESTANAS)[number]["id"];

/** Qué se ve dentro de Actividad. */
export const VISTAS_DE_ACTIVIDAD = localizedList(() => [
  { id: "conversaciones", label: t("Conversations") },
  { id: "tareas", label: t("Tasks") },
  { id: "clientes", label: t("Customers") },
  { id: "registros", label: t("Records") },
] as const);

export type VistaDeActividad = (typeof VISTAS_DE_ACTIVIDAD)[number]["id"];

/** Pestañas sin período ni conexión. */
export const PESTANAS_SIN_FILTROS: ReadonlySet<Pestana> = new Set(["sabe", "atiende", "pruebas"]);

/**
 * Las ocho pestañas de antes siguen abriendo su lugar (Resumen enlaza `?tab=tareas` y `?tab=consumo`,
 * el editor `?tab=conocimiento`): `?tab=probar` abre la actividad con el chat de prueba abierto.
 */
const PESTANAS_DE_ANTES: Record<string, { tab: Pestana; ver?: VistaDeActividad; probar?: true }> = {
  conversaciones: { tab: "actividad", ver: "conversaciones" },
  tareas: { tab: "actividad", ver: "tareas" },
  registros: { tab: "actividad", ver: "registros" },
  conexiones: { tab: "atiende" },
  superpoderes: { tab: "sabe" },
  conocimiento: { tab: "sabe" },
  probar: { tab: "actividad", probar: true },
};

export type UbicacionEnLaFicha = { tab: Pestana; ver: VistaDeActividad; probar: boolean };

/** Pestaña y vista de la URL: las de ahora o las de antes; cualquier otra cosa, la actividad. */
export function ubicacionDe(sp: Record<string, string | undefined>): UbicacionEnLaFicha {
  const antes = sp.tab ? PESTANAS_DE_ANTES[sp.tab] : undefined;
  const tab = PESTANAS.find((p) => p.id === sp.tab)?.id ?? antes?.tab ?? "actividad";
  const ver = VISTAS_DE_ACTIVIDAD.find((v) => v.id === sp.ver)?.id ?? antes?.ver ?? "conversaciones";
  return { tab, ver, probar: Boolean(antes?.probar) || sp.probar === "1" };
}

export function pestanaValida(valor: string | undefined): Pestana {
  return ubicacionDe({ tab: valor }).tab;
}

export const PERIODOS = localizedList(() => [
  { dias: 7, label: t("7 days") },
  { dias: 30, label: t("30 days") },
  { dias: 90, label: t("90 days") },
] as const);

export const DIAS_POR_DEFECTO = 30;

const REF_VALIDO = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** El `ref` de la ruta: el id del agente (ya no hay General virtual, ADR-0192). Otra cosa es null (404). */
export function refValido(ref: string | undefined): string | null {
  const limpio = (ref ?? "").trim();
  return REF_VALIDO.test(limpio) ? limpio.toLowerCase() : null;
}

export function diasValidos(valor: string | undefined): number {
  const n = Number(valor);
  return PERIODOS.some((p) => p.dias === n) ? n : DIAS_POR_DEFECTO;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type FiltrosDeAgente = { dias: number; conexion: string | null; pagina: number; estado: "open" | "closed" | null };

export function filtrosDe(sp: Record<string, string | undefined>): FiltrosDeAgente {
  const pagina = Number(sp.page);
  return {
    dias: diasValidos(sp.dias),
    conexion: sp.conexion && UUID.test(sp.conexion) ? sp.conexion : null,
    pagina: Number.isInteger(pagina) && pagina > 0 ? pagina : 1,
    estado: sp.estado === "open" || sp.estado === "closed" ? sp.estado : null,
  };
}

/** Query de la API para la pestaña: período (`desde`), conexión, página y estado de tareas. */
export function queryDeApi(f: FiltrosDeAgente, ahora: Date = new Date(), conPagina = true): string {
  const qs = new URLSearchParams();
  qs.set("desde", new Date(ahora.getTime() - f.dias * 86_400_000).toISOString());
  if (f.conexion) qs.set("connection_id", f.conexion);
  if (conPagina) qs.set("page", String(f.pagina));
  if (f.estado) qs.set("state", f.estado);
  return qs.toString();
}

/** Enlace de la vista con los filtros vigentes y lo que cambie (`null` quita el parámetro). */
export function hrefDeAgente(
  ref: string,
  actual: { tab: Pestana; ver: VistaDeActividad } & FiltrosDeAgente,
  cambios: Partial<{ tab: Pestana; ver: VistaDeActividad; dias: number; conexion: string | null; page: number; estado: string | null }> = {},
): string {
  const qs = new URLSearchParams();
  const tab = cambios.tab ?? actual.tab;
  if (tab !== "actividad") qs.set("tab", tab);
  const ver = cambios.ver ?? actual.ver;
  if (tab === "actividad" && ver !== "conversaciones") qs.set("ver", ver);
  const dias = cambios.dias ?? actual.dias;
  if (dias !== DIAS_POR_DEFECTO) qs.set("dias", String(dias));
  const conexion = "conexion" in cambios ? cambios.conexion : actual.conexion;
  if (conexion) qs.set("conexion", conexion);
  const estado = "estado" in cambios ? cambios.estado : actual.estado;
  if (estado && tab === "actividad" && ver === "tareas") qs.set("estado", estado);
  const cambiaLaVista = cambios.tab || cambios.ver || cambios.dias || "conexion" in cambios || "estado" in cambios;
  const page = cambios.page ?? (cambiaLaVista ? 1 : actual.pagina);
  if (page > 1) qs.set("page", String(page));
  return `/agents/${ref}${qs.size ? `?${qs.toString()}` : ""}`;
}

const TAREA: Record<string, string> = localized(() => ({
  active: t("In progress"),
  suspended: t("Paused||en-pausa"),
  completed: t("Completed"),
  cancelled: t("Canceled"),
  failed: t("Failed"),
  escalated: t("Handed off to a person"),
}));

export function estadoDeTarea(status: string): string {
  return TAREA[status] ?? t("Other status");
}

const REGISTRO: Record<string, string> = localized(() => ({
  pedido: t("Order"),
  lead: "Lead",
  cita: t("Appointment"),
  promesa: t("Promise to pay"),
}));

export function tipoDeRegistro(kind: string): string {
  return REGISTRO[kind] ?? kind.replaceAll("_", " ");
}

const TIPO_AGENTE: Record<string, string> = localized(() => ({
  specialist: t("Specialist"),
  backoffice: "Back-office",
  core: t("Coordinator"),
}));

export function tipoDeAgente(kind: string): string {
  return TIPO_AGENTE[kind] ?? t("Agent");
}

/**
 * Qué hace el agente, en una frase (AGT-01): su propósito si lo tiene; el Coordinador, que crea el
 * sistema, dice que reparte.
 */
export function papelDelAgente(agente: { key: string; kind: string }, proposito?: string | null): string {
  // Sin el punto final: la frase sigue con «· Atiende en…».
  const texto = proposito?.trim().replace(/\.+$/, "");
  if (texto) return texto;
  if (agente.kind === "core") return t("Routes each conversation to the agent that knows");
  return tipoDeAgente(agente.kind);
}

/** Procedimiento legible: `agendar_cita` → «Agendar cita»; `crear_cotizacion` → «Crear cotización». */
export function nombreDeProcedimiento(id: string): string {
  return conTildes(sinGuiones(id));
}

function sinGuiones(id: string): string {
  const texto = id.split(/[.:/]/).pop()?.replaceAll(/[_-]+/g, " ").trim() ?? id;
  return texto ? texto.charAt(0).toUpperCase() + texto.slice(1) : id;
}

/** Palabras que los ids escriben sin tilde. */
const TILDES: Record<string, string> = localized(() => ({
  direccion: t("address"),
  informacion: t("information"),
  cotizacion: t("quote"),
  confirmacion: t("confirmation"),
  verificacion: t("verification"),
  devolucion: t("refund"),
  ubicacion: t("location"),
  envio: t("delivery"),
  dia: t("day"),
  telefono: t("phone"),
  numero: t("number"),
  metodo: t("method"),
}));

/** Etapa de una tarea en palabras (AGT-07): `confirmar_direccion` → «Confirmar dirección»; `fin`, «Terminó». */
export function nombreDeEtapa(stage: string | null | undefined): string {
  if (!stage) return "—";
  if (stage === "fin" || stage === "end") return t("Finished||termino");
  const nombre = sinGuiones(stage);
  return nombre.replaceAll(/[a-záéíóúñ]+/gi, (palabra) => {
    const con = TILDES[palabra.toLowerCase()];
    if (!con) return palabra;
    return palabra[0] === palabra[0].toUpperCase() ? con.charAt(0).toUpperCase() + con.slice(1) : con;
  });
}

const CIERRE: Record<string, string> = localized(() => ({
  pidio_humano: t("The customer asked for a person"),
  action_error: t("An action failed"),
}));

/** Por qué se cerró una tarea: los códigos del sistema, en palabras; una frase sale igual. */
export function motivoDeTarea(motivo: string): string {
  return CIERRE[motivo] ?? (/^[a-z0-9]+(_[a-z0-9]+)+$/.test(motivo) ? nombreDeProcedimiento(motivo) : motivo);
}

/** pass^k en porcentaje con la tendencia frente a la medición anterior (más reciente primero). */
export function consistencia(mediciones: { pass_k: number; k: number }[]): {
  actual: number | null;
  k: number | null;
  delta: number | null;
} {
  const [ultima, previa] = mediciones;
  if (!ultima) return { actual: null, k: null, delta: null };
  const actual = Math.round(ultima.pass_k * 1000) / 10;
  const delta = previa ? Math.round((ultima.pass_k - previa.pass_k) * 1000) / 10 : null;
  return { actual, k: ultima.k, delta };
}

/** ¿La pestaña Conocimiento aplica? Solo a especialistas (el Coordinador no tiene documentos). */
export function tieneConocimiento(agente: { id?: string | null; kind: string }): boolean {
  return Boolean(agente.id) && agente.kind === "specialist";
}

/** ¿La pestaña Superpoderes aplica? Igual que el editor por pasos: especialistas con id. */
export function tieneSuperpoderes(agente: { id?: string | null; kind: string }): boolean {
  return Boolean(agente.id) && agente.kind === "specialist";
}

/** Conexiones y Probar: cualquier agente real (el General virtual no tiene id ni conexiones propias). */
export function tieneConexiones(agente: { id?: string | null }): boolean {
  return Boolean(agente.id);
}

/** Subir, borrar y reprocesar documentos: escritura en la sección `agents` (o master). */
export function puedeEscribirConocimiento(me: {
  role?: string | null;
  permissions?: Record<string, string | null | undefined> | null;
}): boolean {
  return me.role === "master" || me.permissions?.agents === "write";
}

/** ¿Mostrar «Nuevo agente» y «Editar» (editor de HU-AOS-24)? Escriben en la sección `settings` (o master). */
export function puedeEditarAgentes(me: {
  role?: string | null;
  permissions?: Record<string, string | null | undefined> | null;
}): boolean {
  return me.role === "master" || me.permissions?.settings === "write";
}

/** El agente que crea el sistema con el negocio: la API no deja archivarlo (409 `agent_reserved`). */
export const KEYS_RESERVADAS: ReadonlySet<string> = new Set(["coordinador"]);

export function estaArchivado(agente: { status?: string | null }): boolean {
  return agente.status === "archived";
}

/** Archivar o reactivar: solo agentes reales (con id) que no sean el Coordinador. */
export function puedeArchivar(agente: { id?: string | null; key: string; virtual?: boolean }): boolean {
  return Boolean(agente.id) && !agente.virtual && !KEYS_RESERVADAS.has(agente.key);
}

/** Los archivados van al final de la lista, sin cambiar el orden del resto. */
export function archivadosAlFinal<T extends { status?: string | null }>(agentes: T[]): T[] {
  return [...agentes.filter((a) => !estaArchivado(a)), ...agentes.filter(estaArchivado)];
}

/** Dónde atiende, en palabras: «Atiende en Chat de la tienda», «Atiende en 3 conexiones». */
export function dondeAtiende(conexiones: { label: string }[]): string {
  if (conexiones.length === 0) return t("Not on any connection yet");
  if (conexiones.length === 1) return t("Serves on {label}", { label: conexiones[0].label });
  return t("Serves on {length} connections", { length: conexiones.length });
}

/** Estado del agente en la lista y en la ficha. */
export function estadoDelAgente(agente: { virtual: boolean; published: boolean; status?: string | null }): {
  label: string;
  tono: "success" | "neutral" | "info";
} {
  if (agente.virtual) return { label: t("Assistant history"), tono: "info" };
  if (estaArchivado(agente)) return { label: t("Archived"), tono: "neutral" };
  return agente.published ? { label: t("Serving||atendiendo"), tono: "success" } : { label: t("No active connection"), tono: "neutral" };
}

const CONVERSACION: Record<string, { label: string; tono: "info" | "success" | "warning" }> = localized(() => ({
  open: { label: t("Open"), tono: "info" },
  active: { label: t("Open"), tono: "info" },
  resolved: { label: t("Resolved"), tono: "success" },
  closed: { label: t("Closed||cerrada"), tono: "success" },
  escalated: { label: t("Handed off to a person"), tono: "warning" },
  handoff: { label: t("Handed off to a person"), tono: "warning" },
}));

/** Estado de una conversación del agente; uno que no conocemos no se muestra. */
export function estadoDeConversacion(status: string | null | undefined): { label: string; tono: "info" | "success" | "warning" } | null {
  return (status && CONVERSACION[status]) || null;
}

/** «1 respuesta», «14 respuestas»: lo que la API llama turnos. */
export function respuestas(n: number): string {
  return n === 1 ? t("{n} reply", { n: n.toLocaleString(localeTag()) }) : t("{n} replies", { n: n.toLocaleString(localeTag()) });
}
