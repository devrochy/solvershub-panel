import { NAV_GROUPS, type NavGroupDef } from "@/components/shell/nav";
import type { CollaboratorItem, Me, PackProfile } from "@/lib/api/types";
import { rolLabel, seccionLabel } from "@/lib/labels";
import { t } from "@/lib/i18n";

/**
 * Reglas de la sección Colaboradores (P0 de pruebas, ciclo 2026-10-13). Lógica pura: la
 * página y sus piezas solo la usan. Espejo de `core/admin/collaborators_service.py`: lo que
 * la API rechaza, aquí no se muestra ("nunca un 403 por diseño").
 */

export type Negocio = { slug: string; name: string };

/** Secciones que un dueño no puede otorgar: plataforma y la propia gestión de cuentas. */
const NO_OTORGABLES_POR_EL_DUENO = new Set(["tenants", "qa", "collaborators", "referidos"]);

/** Roles de plataforma (ADR-0134): cuentas sobre las que solo actúa el master. */
const ROLES_DE_PLATAFORMA = new Set(["master", "tester"]);

/** ¿La sesión gestiona la plataforma (campo de negocio, vincular, crear masters)? Solo el master. */
export function esMasterDePlataforma(me: Pick<Me, "role">): boolean {
  return me.role === "master";
}

/** "lectura" / "escritura" / "sin acceso" en vez de `read` / `write` / `none`. */
export function accesoLabel(access: string): string {
  if (access === "write") return t("write");
  if (access === "none") return t("no access");
  return t("read");
}

/**
 * Permiso legible: «Conversaciones: escritura». Con `nombresPorSlug` (master, que ve varios
 * negocios), un permiso acotado a un negocio lleva su nombre: «… · Tienda Norte». Un dueño
 * solo ve los permisos de su negocio, así que no hace falta repetirlo.
 */
export function permisoLegible(
  permiso: { section: string; access: string; scope: string },
  nombresPorSlug?: Record<string, string>,
): string {
  const base = `${seccionLabel(permiso.section)}: ${accesoLabel(permiso.access)}`;
  if (!nombresPorSlug || permiso.scope === "*") return base;
  return `${base} · ${nombresPorSlug[permiso.scope] ?? permiso.scope}`;
}

/** «Tienda Norte · Dueño» para cada vínculo. */
export function vinculoLegible(link: { name: string; role: string }): string {
  return `${link.name} · ${rolLabel(link.role)}`;
}

/** Negocios distintos entre los vínculos de las filas, por nombre. */
export function negociosDeFilas(filas: CollaboratorItem[]): Negocio[] {
  const porSlug = new Map<string, Negocio>();
  for (const fila of filas) {
    for (const link of fila.links) {
      if (!porSlug.has(link.slug)) porSlug.set(link.slug, { slug: link.slug, name: link.name });
    }
  }
  return [...porSlug.values()].sort((a, b) => a.name.localeCompare(b.name, "es"));
}

/** Nombre de cada negocio por slug, para leer los permisos acotados. */
export function nombresPorSlug(filas: CollaboratorItem[]): Record<string, string> {
  return Object.fromEntries(negociosDeFilas(filas).map((n) => [n.slug, n.name]));
}

/** Filas vinculadas al negocio (`""` = todas). */
export function filtrarPorNegocio(filas: CollaboratorItem[], slug: string): CollaboratorItem[] {
  if (!slug) return filas;
  return filas.filter((fila) => fila.links.some((link) => link.slug === slug));
}

/**
 * ¿La sesión puede actuar sobre esta cuenta? El master, sobre todas. Un dueño (o un tester,
 * que en Colaboradores actúa como dueño) no toca las cuentas de plataforma ni a los otros
 * dueños del negocio: la API lo rechazaría, así que las acciones no se muestran.
 */
export function puedeActuarSobre(fila: CollaboratorItem, esMaster: boolean): boolean {
  if (esMaster) return true;
  if (fila.is_platform_master || ROLES_DE_PLATAFORMA.has(fila.role)) return false;
  if (fila.is_self) return true;
  const esDueno = fila.role === "owner" || fila.links.some((link) => link.role === "owner");
  return !esDueno;
}

/** ¿La sesión puede dar de baja esta cuenta? La API ya lo calcula (`can_delete`). */
export function puedeEliminar(fila: CollaboratorItem): boolean {
  return fila.can_delete === true && !fila.is_self;
}

/** ¿La sesión puede reactivar esta cuenta eliminada? (`can_reactivate` de la API). */
export function puedeReactivar(fila: CollaboratorItem): boolean {
  return fila.deleted === true && fila.can_reactivate === true;
}

/** Secciones que se pueden otorgar o revocar desde esta sesión, ordenadas. */
export function seccionesOtorgables(permisos: Me["permissions"] | null | undefined, esMaster: boolean): string[] {
  return Object.keys(permisos ?? {})
    .filter((seccion) => permisos?.[seccion] && (esMaster || !NO_OTORGABLES_POR_EL_DUENO.has(seccion)))
    .sort();
}

/** Aviso tras el alta según lo que hizo la API (`resultado` de `POST /admin/collaborators`). */
export function mensajeDeAlta(resultado: string | undefined): string {
  if (resultado === "invitado") return t("That email already has an account: an invitation to the business was sent to it.");
  return t("Account created. They can now sign in to the panel with the password you set.");
}

/** `kind` de edición que este panel sabe resolver; cualquier otro se muestra solo en lectura (ADR-0176). */
export const KIND_PERMISOS_DE_GESTOR = "cobranza_gestor_permisos";

export type PerfilDePack = {
  /** Clave estable para la lista (pack + perfil). */
  clave: string;
  /** Rol de pack que da este perfil (`pack:rol`, como lo pide `POST …/pack-roles/revoke`). */
  rol: string;
  etiqueta: string;
  /** `null` cuando el servidor recortó el detalle: no tienes acceso a ese pack. */
  detalle: {
    estatus: string | null;
    carteras: { id: string; nombre: string }[];
    permisos: { activos: number; total: number } | null;
  } | null;
  /** Solo con `edit.kind` conocido y detalle visible. */
  edicion: { kind: typeof KIND_PERMISOS_DE_GESTOR; refId: string } | null;
};

function texto(v: unknown): string | null {
  return typeof v === "string" && v.trim() ? v : null;
}

function entero(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.floor(v) : null;
}

/**
 * Traduce un `PackProfile` del servidor a lo que la fila pinta. El `resumen` lo define cada pack y
 * llega como objeto abierto: aquí solo se leen los campos conocidos y lo demás se ignora, así un
 * perfil con otra forma (u otro pack) nunca rompe la fila.
 */
export function perfilDePack(perfil: PackProfile): PerfilDePack {
  const clave = `${perfil.pack}:${perfil.ref_id}`;
  const rol = `${perfil.pack}:${perfil.role_id}`;
  const etiqueta = perfil.etiqueta || perfil.role_id;
  const resumen = perfil.resumen ?? null;
  if (resumen === null) return { clave, rol, etiqueta, detalle: null, edicion: null };
  const carteras = Array.isArray(resumen.carteras)
    ? resumen.carteras.flatMap((c) => {
        const o = c as { id?: unknown; nombre?: unknown };
        const id = texto(o?.id);
        const nombre = texto(o?.nombre);
        return id && nombre ? [{ id, nombre }] : [];
      })
    : [];
  const activos = entero(resumen.permisos_activos);
  const total = entero(resumen.permisos_total);
  const edicion: PerfilDePack["edicion"] =
    perfil.edit?.kind === KIND_PERMISOS_DE_GESTOR
      ? { kind: KIND_PERMISOS_DE_GESTOR, refId: perfil.edit.ref_id }
      : null;
  return {
    clave,
    rol,
    etiqueta,
    detalle: {
      estatus: texto(resumen.estatus),
      carteras,
      permisos: activos !== null && total !== null ? { activos, total } : null,
    },
    edicion,
  };
}

/** ¿La cuenta es dueña de algún negocio (en su cuenta o en un vínculo)? */
export function esDueno(fila: Pick<CollaboratorItem, "role" | "links">): boolean {
  return fila.role === "owner" || fila.links.some((link) => link.role === "owner");
}

/** Rol de la fila en palabras (EQU-02): Master, Dueño o el rol de su cuenta. */
export function rolDeCuenta(fila: CollaboratorItem): string {
  if (fila.is_platform_master) return rolLabel("master");
  return rolLabel(esDueno(fila) ? "owner" : fila.role);
}

/** Qué puede ver, en una frase (EQU-06): lo da su rol, con los cambios hechos a esta persona. */
export function resumenDePermisos(fila: CollaboratorItem): string {
  if (fila.is_platform_master || fila.role === "master" || esDueno(fila)) return t("Full access");
  const cambios = fila.permissions.length;
  if (cambios === 0) return t("Based on their role");
  return cambios === 1 ? t("Based on their role, with {cambios} change", { cambios }) : t("Based on their role, with {cambios} changes", { cambios });
}

/** Perfil de cobranza resumido para la fila (EQU-09): «Gestor · 2 carteras». `null` si no tiene. */
export function resumenDePerfiles(fila: CollaboratorItem): string | null {
  const partes = (fila.pack_profiles ?? []).map(perfilDePack).map((perfil) => {
    const trozos = [perfil.etiqueta];
    const detalle = perfil.detalle;
    if (detalle?.estatus && detalle.estatus !== "activo") trozos.push(detalle.estatus);
    if (detalle) {
      const n = detalle.carteras.length;
      trozos.push(n === 0 ? t("no portfolios") : n === 1 ? detalle.carteras[0].nombre : t("{n} portfolios", { n }));
    }
    return trozos.join(" · ");
  });
  return partes.length ? partes.join("; ") : null;
}

export type FilaDePermiso = { section: string; label: string };
export type GrupoDePermisos = { id: string; label: string; filas: FilaDePermiso[] };

type Lugar = { grupo: number; orden: number; label: string; prioridad: number; /** Solo en la primera pestaña: su nombre propio. */ pestana?: string };

/**
 * Dónde vive cada sección en el menú: una entrada suelta o la primera pestaña de una entrada
 * llevan el nombre de la entrada; las demás pestañas, «Entrada · Pestaña». Si una sección aparece
 * en varios sitios gana el más directo (Configuración y no Agentes · Colaboración).
 */
function lugaresDelMenu(grupos: NavGroupDef[]) {
  const lugares = new Map<string, Lugar>();
  const packs = new Map<string, Omit<Lugar, "prioridad">>();
  let orden = 0;
  const poner = (section: string, lugar: Lugar) => {
    const previo = lugares.get(section);
    if (!previo || lugar.prioridad < previo.prioridad) lugares.set(section, lugar);
  };
  grupos.forEach((grupo, gi) => {
    for (const item of grupo.items) {
      if (!item.tabs) {
        poner(item.section, { grupo: gi, orden: orden++, label: item.label, prioridad: 0 });
        continue;
      }
      if (item.pack) packs.set(item.pack, { grupo: gi, orden, label: item.label });
      item.tabs.forEach((tab, ti) => {
        const label = ti === 0 ? item.label : `${item.label} · ${tab.pestana ?? tab.label}`;
        const pestana = ti === 0 ? (tab.pestana ?? tab.label) : undefined;
        poner(tab.section, { grupo: gi, orden: orden++, label, prioridad: ti === 0 ? 1 : 2, pestana });
      });
    }
  });
  return { lugares, packs };
}

/**
 * Secciones de permisos agrupadas y nombradas como el menú (EQU-05): Operación, Tu asistente,
 * Negocio, Cuenta. Una sección de un pack que no es pestaña (p. ej. los tipos de cita) va bajo
 * la entrada del pack; lo que no está en el menú queda en «Otras». Cuando el pack entero y su primera
 * pestaña son secciones distintas, cada fila dice cuál es: dos «Cobranza» iguales hacían cerrar solo el
 * resumen creyendo cerrar el módulo (A-23).
 */
export function gruposDePermisos(secciones: string[], grupos: NavGroupDef[] = NAV_GROUPS): GrupoDePermisos[] {
  const { lugares, packs } = lugaresDelMenu(grupos);
  const ubicadas = secciones.map((section) => {
    const lugar = lugares.get(section);
    const [pack, sub] = section.split(":");
    if (lugar) {
      const conPackAparte = sub && lugar.pestana && secciones.includes(pack) && !lugares.has(pack);
      return { section, ...lugar, label: conPackAparte ? `${lugar.label} · ${lugar.pestana}` : lugar.label };
    }
    const entrada = packs.get(pack);
    if (entrada) {
      const nombre = sub ? (seccionLabel(section).split(" · ").pop() ?? sub) : "";
      if (!sub) return { section, ...entrada, orden: entrada.orden - 0.5, label: t("{label} (whole module)", { label: entrada.label }) };
      return { section, ...entrada, orden: entrada.orden + 0.5, label: nombre ? `${entrada.label} · ${nombre}` : entrada.label };
    }
    return { section, grupo: grupos.length, orden: 0, label: seccionLabel(section) };
  });
  ubicadas.sort((a, b) => a.grupo - b.grupo || a.orden - b.orden || a.label.localeCompare(b.label, "es"));
  const salida: GrupoDePermisos[] = [];
  for (const u of ubicadas) {
    const def = grupos[u.grupo];
    const id = def?.id ?? "otras";
    let grupo = salida.find((g) => g.id === id);
    if (!grupo) {
      grupo = { id, label: def?.label ?? t("Others||otras"), filas: [] };
      salida.push(grupo);
    }
    grupo.filas.push({ section: u.section, label: u.label });
  }
  return salida;
}

/**
 * Mapa que se guarda con `set_permissions`: solo lo cambiado para esta persona. Una sección
 * ausente vuelve a lo que da su rol (así «Volver a lo de su rol» es quitarla del mapa).
 */
export function permisosAGuardar(estado: Record<string, { access: string; heredado: boolean }>, secciones: string[]) {
  return Object.fromEntries(
    secciones.filter((s) => estado[s] && !estado[s].heredado).map((s) => [s, estado[s].access]),
  );
}

export type EstadoDePermiso = { access: string; heredado: boolean };
type MapaDePermisos = Record<string, EstadoDePermiso>;

/** Lo que da su rol, si se sabe: solo de las secciones que venían sin cambios. */
const delRol = (original: MapaDePermisos, section: string) =>
  original[section]?.heredado ? original[section].access : undefined;

const subsecciones = (estado: MapaDePermisos, section: string) =>
  Object.keys(estado).filter((s) => s.startsWith(`${section}:`));

/**
 * Cambia el nivel de una sección y deja en pantalla lo que de verdad va a quedar. Una sección de
 * pack arrastra sus subsecciones (A-23): «Sin acceso» las cierra todas; «Ver» y «Editar» mueven las
 * que tenían el mismo nivel que el pack y respetan las que se habían dejado distintas.
 */
export function fijarPermiso(estado: MapaDePermisos, original: MapaDePermisos, section: string, access: string): MapaDePermisos {
  const padre = section.includes(":") ? estado[section.split(":")[0]] : undefined;
  // Con el pack cambiado, una subsección sin fila toma el nivel del pack y no el del rol: hay que mandarla.
  const sigueAlRol = delRol(original, section) === access && (!padre || padre.heredado);
  const nuevo = { ...estado, [section]: { access, heredado: sigueAlRol } };
  for (const sub of subsecciones(estado, section)) {
    const sigueAlPack = access === "none" || estado[sub].access === estado[section]?.access;
    const nivel = sigueAlPack ? access : estado[sub].access;
    nuevo[sub] = { access: nivel, heredado: sigueAlRol && delRol(original, sub) === nivel };
  }
  return nuevo;
}

/** «Volver a lo de su rol»; en un pack, también las subsecciones que lo seguían. */
export function volverPermisoAlRol(estado: MapaDePermisos, original: MapaDePermisos, section: string): MapaDePermisos {
  const siguen = subsecciones(estado, section).filter((s) => estado[s].access === estado[section]?.access);
  const vueltas = [section, ...siguen].map((s) => [s, { access: delRol(original, s) ?? "", heredado: true }]);
  return { ...estado, ...Object.fromEntries(vueltas) };
}
