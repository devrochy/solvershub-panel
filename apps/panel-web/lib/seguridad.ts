import type { components } from "@/lib/api/schema";
import type { Me } from "@/lib/api/types";
import { distanciaRelativa } from "@/lib/crons";
import { diaEnPalabras } from "@/lib/plataforma";
import { joinList, localized, localizedList, t } from "@/lib/i18n";

/**
 * Reglas de la sección Seguridad (HU-ACC-04, ADR-0174): dispositivos de las cuentas, política
 * por rol y alertas de acceso. Lógica pura: las páginas y sus piezas solo la usan. Espejo de
 * `core/access/devices.py`: lo que la API rechaza por permiso o por estado, aquí no se ofrece
 * ("nunca un 403 por diseño"); lo que depende de otra petición (estado desactualizado) lo
 * explica el diálogo.
 */

export type DispositivoAcceso = components["schemas"]["AccessDeviceOut"];
export type EventoAcceso = components["schemas"]["AccessEventOut"];
export type PoliticaAcceso = components["schemas"]["AccessPolicyOut"];
export type PaginaDeDispositivos = components["schemas"]["AccessDevicePage"];
export type PaginaDeEventos = components["schemas"]["AccessEventPage"];

export type EstadoDispositivo = DispositivoAcceso["estado"];
export type ValorPolitica = PoliticaAcceso["owner"];
export type RolPolitica = keyof PoliticaAcceso;
export type SeveridadEvento = EventoAcceso["severidad"];
export type TipoEvento = EventoAcceso["tipo"];

export type Tono = "neutral" | "info" | "success" | "warning" | "danger";

export const ESTADO_DISPOSITIVO: Record<EstadoDispositivo, { label: string; tone: Tono }> = localized(() => ({
  pendiente: { label: t("Awaiting approval"), tone: "warning" },
  activo: { label: t("Active||activo"), tone: "success" },
  bloqueado: { label: t("Blocked"), tone: "danger" },
}));

export const ESTADOS: EstadoDispositivo[] = ["pendiente", "activo", "bloqueado"];

const ROL_DE_ACCESO: Record<string, string> = localized(() => ({
  owner: t("Owner"),
  colaborador: t("Collaborator"),
  gestor: t("Collector"),
  master: t("Platform admin"),
}));

/** Rol con el que la cuenta se registró (el gestor es colaborador en el core): «Gestor», «Dueño»… */
export function rolDelDispositivo(d: Pick<DispositivoAcceso, "rol_al_registrar" | "cuenta">): string {
  const clave = d.rol_al_registrar ?? d.cuenta?.rol ?? "";
  return ROL_DE_ACCESO[clave] ?? "—";
}

export const ROLES_POLITICA: { clave: RolPolitica; label: string; detalle: string }[] = localizedList(() => [
  { clave: "owner", label: t("Owner"), detalle: t("Whoever manages the business.") },
  { clave: "colaborador", label: t("Collaborator"), detalle: t("Team members with panel access.") },
  { clave: "gestor", label: t("Collector"), detalle: t("Collections field accounts.") },
]);

export const VALOR_POLITICA: Record<ValorPolitica, { label: string; explicacion: string }> = localized(() => ({
  abierto: {
    label: t("No approval"),
    explicacion: t("Each person's first device gets in right away; you'll see the notice in Security activity."),
  },
  restringido: {
    label: t("With approval"),
    explicacion: t("A new device waits for your approval; meanwhile it can't access the app."),
  },
}));

/** El límite real de esta política, que la UI debe decir (ADR-0174 §8). */
export const LIMITE_DE_LA_POLITICA =
  () => t("In the app this stops anyone without your approval; it doesn't prevent signing in through the web panel. For owner and collaborator it's a hygiene measure (lost or shared phone), not a barrier.");

/** Aviso al dejar al dueño en «Restringido»: la app vigente no tiene flujo de vinculación para él. */
export const AVISO_DUENO_RESTRINGIDO =
  () => t("The app installed today has no screen for an owner to link a new device: with approval on, an owner's new device stays pending and their app session closes until another owner approves it here.");

export const TIPO_EVENTO: Record<TipoEvento, string> = localized(() => ({
  login_fallido: t("Failed sign-in attempt"),
  login_bloqueado: t("Access blocked after attempts"),
  dispositivo_nuevo: t("New device"),
  dispositivo_pendiente: t("Device pending approval"),
  dispositivo_aprobado: t("Device approved"),
  dispositivo_bloqueado_usado: t("Blocked device tried to get in"),
  acceso_denegado_politica: t("Access denied by policy"),
  dispositivo_sin_id: t("Device without identifier"),
  dispositivo_compartido: t("Device used by several accounts"),
  politica_cambiada: t("Policy changed"),
  acceso_master: t("Platform admin access"),
  legado_pack: t("Attempt from the previous sign-in method"),
}));

export const TIPOS_DE_EVENTO = localizedList(() => Object.keys(TIPO_EVENTO) as TipoEvento[]);

export const SEVERIDAD: Record<SeveridadEvento, { label: string; tone: Tono }> = localized(() => ({
  info: { label: t("Informational||informativa"), tone: "neutral" },
  aviso: { label: t("Warning"), tone: "warning" },
  critico: { label: t("Critical||critica"), tone: "danger" },
}));

export const SEVERIDADES: SeveridadEvento[] = ["info", "aviso", "critico"];

export const CANAL: Record<EventoAcceso["canal"], string> = localized(() => ({
  campo: t("Field app"),
  panel_apk: t("Mobile app"),
  campo_v1: t("Field app (previous)"),
}));

export type AccionDispositivo = "aprobar" | "reactivar" | "bloquear" | "dar_de_baja";

export type ContextoDeAcciones = {
  /** Tiene `devices` en escritura. */
  puedeEscribir: boolean;
  /** Dueño del negocio o administrador de plataforma. */
  esDuenoOMaster: boolean;
  /** Cuenta que mira la lista: no puede aprobar ni reactivar su propio equipo. */
  miAdminId: string | null;
};

/** El tester actúa como dueño de su negocio de pruebas (misma regla que Colaboradores). */
export function contextoDeAcciones(me: Me | null): ContextoDeAcciones {
  if (!me) return { puedeEscribir: false, esDuenoOMaster: false, miAdminId: null };
  const esMaster = me.role === "master";
  const esDuenoOMaster = esMaster || me.role === "tester" || me.tenant?.role === "owner";
  return {
    puedeEscribir: esDuenoOMaster || me.permissions?.devices === "write",
    esDuenoOMaster,
    miAdminId: me.admin_id,
  };
}

/**
 * Acciones que la API acepta sobre esta fila para quien mira:
 * - pendiente: aprobar y dar de baja; activo: bloquear y dar de baja; bloqueado: reactivar y nada más
 *   (dar de baja un bloqueado haría desaparecer el bloqueo con la política abierta);
 * - los equipos de un dueño solo los gestiona un dueño o el master;
 * - nadie aprueba ni reactiva su propio equipo.
 */
export function accionesDeDispositivo(d: DispositivoAcceso, ctx: ContextoDeAcciones): AccionDispositivo[] {
  if (!ctx.puedeEscribir) return [];
  if (d.cuenta?.rol === "owner" && !ctx.esDuenoOMaster) return [];
  const propio = ctx.miAdminId !== null && d.cuenta?.id === ctx.miAdminId;
  switch (d.estado) {
    case "pendiente":
      return propio ? ["dar_de_baja"] : ["aprobar", "dar_de_baja"];
    case "activo":
      return ["bloquear", "dar_de_baja"];
    case "bloqueado":
      return propio ? [] : ["reactivar"];
  }
}

/** Cuerpo del POST de cada acción; `esperado` es el estado que el usuario veía (409 si cambió). */
export function cuerpoDeAccion(
  accion: AccionDispositivo,
  d: Pick<DispositivoAcceso, "estado">,
  extra: { motivo?: string; alcance?: "cuenta" | "equipo" } = {},
): Record<string, unknown> {
  switch (accion) {
    case "aprobar":
    case "reactivar":
      return { esperado: d.estado };
    case "bloquear":
      return {
        esperado: d.estado,
        alcance: extra.alcance ?? "cuenta",
        ...(extra.motivo?.trim() ? { motivo: extra.motivo.trim() } : {}),
      };
    case "dar_de_baja":
      return { esperado: d.estado };
  }
}

export const RUTA_DE_ACCION: Record<AccionDispositivo, string> = {
  aprobar: "aprobar",
  reactivar: "aprobar",
  bloquear: "bloquear",
  dar_de_baja: "dar-de-baja",
};

export const ETIQUETA_DE_ACCION: Record<AccionDispositivo, string> = localized(() => ({
  aprobar: t("Approve device"),
  reactivar: t("Reactivate device"),
  bloquear: t("Block device"),
  dar_de_baja: t("Deactivate"),
}));

/** Qué pasó con una acción rechazada, en una frase que dice cómo seguir. */
export function mensajeDeAccionRechazada(status: number, code: string | undefined, mensaje: string | undefined): string {
  if (status === 409 && code === "estado_desactualizado") {
    return t("This device changed while you were looking at it. The list was refreshed; check its status and try again.");
  }
  return mensaje || t("Couldn't complete the action. Try again.");
}

export type CuentaSinEquipo = { id: string; email: string };

/** Cuentas de dueño que se quedarían sin equipo activo al restringir (`details.cuentas` del 409). */
export function cuentasSinEquipo(details: unknown): CuentaSinEquipo[] {
  const cuentas = (details as { cuentas?: unknown } | null | undefined)?.cuentas;
  if (!Array.isArray(cuentas)) return [];
  return cuentas.filter(
    (c): c is CuentaSinEquipo => !!c && typeof c.id === "string" && typeof c.email === "string",
  );
}

/** ¿El cambio deja a un dueño en «Restringido» desde otro valor? Hay que avisar antes de guardar. */
export function restringeAlDueno(actual: PoliticaAcceso, nueva: PoliticaAcceso): boolean {
  return nueva.owner === "restringido" && actual.owner !== "restringido";
}

export function hayCambios(actual: PoliticaAcceso, nueva: PoliticaAcceso): boolean {
  return ROLES_POLITICA.some(({ clave }) => actual[clave] !== nueva[clave]);
}

/** Texto del dispositivo para listas: etiqueta del equipo o su plataforma, sin enums crudos. */
export function nombreDelEquipo(d: Pick<DispositivoAcceso, "device_label" | "plataforma" | "legacy">): string {
  if (d.device_label?.trim()) return d.device_label.trim();
  if (d.legacy) return t("Device from the previous sign-in method");
  return d.plataforma === "ios" ? "iPhone" : "Android";
}

// ----------------------------------------------------------------------------- en palabras (SEG)
type Cuenta = DispositivoAcceso["cuenta"];

/** Quién: el nombre de la cuenta, su correo o «una cuenta». */
export function quienEs(cuenta: Cuenta | undefined): string {
  return cuenta?.nombre?.trim() || cuenta?.email || t("an account");
}

/** «Pixel 8 · Android», sin repetir el sistema cuando la etiqueta ya lo dice. */
export function equipoEnPalabras(d: Pick<DispositivoAcceso, "device_label" | "plataforma" | "legacy">): string {
  const nombre = nombreDelEquipo(d);
  const sistema = d.plataforma === "ios" ? "iPhone" : "Android";
  return nombre === sistema || nombre.toLowerCase().includes(sistema.toLowerCase()) ? nombre : `${nombre} · ${sistema}`;
}

/** La línea de un equipo (SEG-05): qué es y qué pasó con él, en palabras. */
export function lineaDelEquipo(d: DispositivoAcceso, ahora: Date = new Date()): string {
  const equipo = equipoEnPalabras(d);
  if (d.estado === "pendiente") return t("{equipo} · asked to get in {distanciaRelativa}", { equipo, distanciaRelativa: distanciaRelativa(d.created_at, ahora) });
  if (d.estado === "bloqueado") {
    const cuando = d.bloqueado_at ? ` ${t("on {diaEnPalabras}", { diaEnPalabras: diaEnPalabras(d.bloqueado_at) })}` : "";
    const alcance = d.bloqueo_equipo ? ` ${t("for all accounts")}` : "";
    return t("{equipo} · blocked{alcance}{cuando}{value}", { equipo, alcance, cuando, value: d.motivo ? ` · ${d.motivo}` : "" });
  }
  return d.ultimo_uso_at ? t("{equipo} · used {distanciaRelativa}", { equipo, distanciaRelativa: distanciaRelativa(d.ultimo_uso_at, ahora) }) : t("{equipo} · not used yet", { equipo });
}

/** Cada alerta en una frase (SEG-07): quién hizo qué. */
export function fraseDeEvento(e: Pick<EventoAcceso, "tipo" | "cuenta" | "detalle">): string {
  const quien = quienEs(e.cuenta);
  switch (e.tipo) {
    case "dispositivo_pendiente":
      return t("{quien} asked to get in from a new device", { quien });
    case "dispositivo_nuevo":
      return t("{quien} signed in from a new device", { quien });
    case "dispositivo_aprobado":
      return t("A device of {quien} was approved", { quien });
    case "dispositivo_bloqueado_usado":
      return t("A blocked device of {quien} tried to get in", { quien });
    case "login_fallido": {
      const previas = Number((e.detalle as { repeticiones_previas?: unknown } | null)?.repeticiones_previas ?? 0);
      const veces = Number.isFinite(previas) && previas > 0 ? t("{previas} failed attempts", { previas: previas + 1 }) : t("One failed attempt");
      return e.cuenta ? t("{veces} to sign in with {quien}'s account", { veces, quien }) : t("{veces} to sign in with an account that doesn't exist", { veces });
    }
    case "login_bloqueado":
      return t("Sign-in for {quien} was blocked after failed attempts", { quien });
    case "acceso_denegado_politica":
      return t("The policy kept {quien} from signing in on an unapproved device", { quien });
    case "dispositivo_sin_id":
      return t("{quien} tried to sign in from a device that didn't identify itself", { quien });
    case "dispositivo_compartido":
      return t("A device of {quien} is used by several accounts", { quien });
    case "politica_cambiada":
      return e.cuenta ? t("{quien} changed the new-device policy", { quien }) : t("The new-device policy was changed");
    case "acceso_master":
      return t("The platform admin accessed the business");
    case "legado_pack":
      return t("{quien} tried to sign in with the app's previous sign-in method", { quien });
  }
}

/** El canal `panel_apk` es el panel y la app: los distingue `detalle.origen`; los eventos viejos no lo traen. */
function origenDelEvento(e: Pick<EventoAcceso, "canal"> & Partial<Pick<EventoAcceso, "detalle">>): string {
  const origen = (e.detalle as { origen?: unknown } | null | undefined)?.origen;
  return e.canal === "panel_apk" && origen === "panel" ? t("Web panel") : CANAL[e.canal];
}

/** Desde dónde, con qué equipo y cuándo: la segunda línea de una alerta. */
export function lineaDeEvento(
  e: Pick<EventoAcceso, "canal" | "device_id_corto" | "ip" | "occurred_at"> & Partial<Pick<EventoAcceso, "detalle">>,
  ahora: Date = new Date(),
): string {
  return [origenDelEvento(e), e.ip ? `IP ${e.ip}` : null, distanciaRelativa(e.occurred_at, ahora)].filter(Boolean).join(" · ");
}

/** La política en una línea (SEG-02): «Gestores: necesitan tu aprobación · Dueño y colaboradores: entran sin aprobación». */
export function resumenDePolitica(p: PoliticaAcceso): string {
  const plural: Record<RolPolitica, string> = { owner: t("Owner"), colaborador: t("collaborators"), gestor: t("collectors") };
  const grupo = (valor: ValorPolitica) =>
    ROLES_POLITICA.filter(({ clave }) => p[clave] === valor).map(({ clave }) => plural[clave]);
  const unir = (roles: string[]) => {
    const texto = joinList(roles);
    return texto.charAt(0).toUpperCase() + texto.slice(1);
  };
  const con = grupo("restringido");
  const sin = grupo("abierto");
  return [
    con.length ? (con.length > 1 || p.owner !== "restringido" ? t("{unir}: need your approval", { unir: unir(con) }) : t("{unir}: needs your approval", { unir: unir(con) })) : null,
    sin.length ? (sin.length > 1 || p.owner !== "abierto" ? t("{unir}: get in without approval", { unir: unir(sin) }) : t("{unir}: gets in without approval", { unir: unir(sin) })) : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

/** Qué alertas ver (SEG-09): las palabras del negocio sobre los niveles de la API. */
export const VISTAS_DE_ALERTAS: { value: string; label: string; severidad?: SeveridadEvento }[] = localizedList(() => [
  { value: "", label: t("All||todas") },
  { value: "critico", label: t("Need attention"), severidad: "critico" },
  { value: "aviso", label: t("Warnings"), severidad: "aviso" },
  { value: "info", label: t("Informational||informativas"), severidad: "info" },
]);

/** El equipo de la lista al que se refiere una alerta (misma cuenta y mismo identificador corto). */
export function equipoDelEvento(
  e: Pick<EventoAcceso, "cuenta" | "device_id_corto">,
  equipos: DispositivoAcceso[],
): DispositivoAcceso | undefined {
  if (!e.device_id_corto) return undefined;
  return equipos.find((d) => d.device_id_corto === e.device_id_corto && (!e.cuenta || d.cuenta?.id === e.cuenta.id));
}
