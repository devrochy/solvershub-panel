import type { components } from "@/lib/api/schema";

/**
 * Asistente para conectar el correo SMTP (HU-CONN-31, SPEC-56): reglas puras del alta guiada. Sin JSX ni fetch.
 * El catálogo de proveedores (host, puerto, seguridad y guía) lo sirve el backend (HU-CONN-29): aquí no se repite.
 */

export type ProveedorCorreo = components["schemas"]["ProveedorCorreo"];
export type ResultadoPruebaCorreo = components["schemas"]["SmtpTestResponse"];
export type CodigoPruebaCorreo = ResultadoPruebaCorreo["codigo"];
export type SeguridadCorreo = "ssl" | "starttls";

/** Tipo de conexión del catálogo al que pertenece el asistente. */
export const TIPO_CORREO = "email_smtp";

/** Base del BFF del asistente (`app/api/connections/email-providers` y `email_smtp/test`). */
export const BFF_CORREO = "/api/connections";

/** Los cuatro pasos del asistente, en orden. */
export const PASOS_CORREO = [
  { id: "proveedor", titulo: "Proveedor" },
  { id: "guia", titulo: "Guía" },
  { id: "datos", titulo: "Datos" },
  { id: "probar", titulo: "Probar y guardar" },
] as const;

export type IdPasoCorreo = (typeof PASOS_CORREO)[number]["id"];

/** Puertos que el servidor acepta (HU-CONN-30). */
export const PUERTOS_CORREO = [465, 587, 25, 2525] as const;

export type DatosCorreo = {
  host: string;
  port: string;
  security: SeguridadCorreo | "";
  usuario: string;
  contrasena: string;
  remitente: string;
  /** Nombre con el que se reconoce la conexión en la lista. */
  nombre: string;
  /** El remitente ya se escribió a mano: deja de seguir al usuario. */
  remitenteEditado: boolean;
};

const CORREO = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/;

/** El proveedor «Otro»: sin servidor ni puerto, el dueño los llena. */
export function esProveedorLibre(p: Pick<ProveedorCorreo, "host">): boolean {
  return !p.host;
}

/** Valores de partida del paso de datos: lo que el catálogo trae y, con usuario literal, ese usuario. */
export function datosIniciales(p: ProveedorCorreo): DatosCorreo {
  return {
    host: p.host,
    port: p.port == null ? "" : String(p.port),
    security: p.security ?? "",
    usuario: p.usuario_literal ?? "",
    contrasena: "",
    remitente: "",
    nombre: `Correo de ${p.nombre}`,
    remitenteEditado: false,
  };
}

/** Cambia el usuario; si todavía es un correo y el remitente no se tocó, el remitente lo sigue. */
export function conUsuario(datos: DatosCorreo, usuario: string): DatosCorreo {
  const sigue = !datos.remitenteEditado && CORREO.test(usuario.trim());
  return { ...datos, usuario, remitente: sigue ? usuario.trim() : datos.remitenteEditado ? datos.remitente : "" };
}

/** Cambia el puerto y, mientras la seguridad no se haya elegido, propone la usual (465 SSL, 587 STARTTLS). */
export function conPuerto(datos: DatosCorreo, port: string): DatosCorreo {
  const n = Number(port);
  const propuesta: SeguridadCorreo | "" = n === 465 ? "ssl" : n === 587 ? "starttls" : "";
  return { ...datos, port, security: datos.security || propuesta };
}

export type ErroresDatos = Partial<Record<"host" | "port" | "security" | "usuario" | "contrasena" | "remitente" | "nombre", string>>;

/** Lo que se revisa antes de llamar al servidor de correo. */
export function erroresDeDatos(datos: DatosCorreo): ErroresDatos {
  const errores: ErroresDatos = {};
  if (!datos.host.trim()) errores.host = "Escribe el servidor de salida de tu proveedor, por ejemplo smtp.tuproveedor.com.";
  const puerto = Number(datos.port);
  if (!datos.port.trim() || !(PUERTOS_CORREO as readonly number[]).includes(puerto)) {
    errores.port = "Usa el puerto 465 (SSL) o 587 (STARTTLS); algunos servidores también aceptan 25 o 2525.";
  }
  if (!datos.security) errores.security = "Elige SSL o STARTTLS: no se envían correos sin cifrar.";
  if (!datos.usuario.trim()) errores.usuario = "Escribe el usuario que te dio tu proveedor.";
  if (!datos.contrasena) errores.contrasena = "Pega la contraseña o la clave que creaste con tu proveedor.";
  if (!CORREO.test(datos.remitente.trim())) errores.remitente = "Escribe el correo desde el que enviarás, por ejemplo contacto@tunegocio.com.";
  if (!datos.nombre.trim()) errores.nombre = "Ponle un nombre para reconocerla en Conexiones.";
  return errores;
}

/** Cuerpo de `POST /email_smtp/test`: no lleva destinatario, el correo va al de quien prueba. */
export function cuerpoDePrueba(datos: DatosCorreo) {
  return {
    host: datos.host.trim(),
    port: Number(datos.port),
    security: datos.security as SeguridadCorreo,
    username: datos.usuario.trim(),
    password: datos.contrasena,
    from_address: datos.remitente.trim(),
  };
}

/** Cuerpo de `POST /manual`: `use_tls` no se manda (el servidor lo deriva de `security`). */
export function cuerpoDeGuardado(datos: DatosCorreo) {
  return {
    type_id: TIPO_CORREO,
    label: datos.nombre.trim(),
    values: { ...cuerpoDePrueba(datos) },
  };
}

/** Huella de lo que se probó: si cambia algo, la prueba anterior ya no vale para «Guardar y activar». */
export function huellaDePrueba(datos: DatosCorreo): string {
  return JSON.stringify(cuerpoDePrueba(datos));
}

/** Errores de contraseña: el panel la vacía para que se escriba de nuevo. */
export function limpiaContrasena(codigo: string): boolean {
  return codigo === "auth_invalida" || codigo === "auth_requiere_app_password";
}

/** A qué paso lleva «Revisar»: la guía si faltó algo en la cuenta del proveedor, los datos si fue un dato. */
export function pasoParaCorregir(codigo: string): IdPasoCorreo | null {
  switch (codigo) {
    case "auth_requiere_app_password":
    case "puerto_bloqueado":
      return "guia";
    case "auth_invalida":
    case "host_no_resuelve":
    case "host_no_permitido":
    case "puerto_no_permitido":
    case "tls_fallo":
    case "remitente_rechazado":
    case "remitente_invalido":
      return "datos";
    default:
      return null;
  }
}

/** Texto del botón que lleva al paso a corregir, con el nombre del proveedor cuando es la guía. */
export function textoDeCorregir(paso: IdPasoCorreo, proveedor: ProveedorCorreo): string {
  return paso === "guia" ? `Ver la guía de ${proveedor.nombre}` : "Revisar los datos";
}

/** Consecuencia que se explica al guardar sin una prueba que haya llegado. */
export const TEXTO_GUARDAR_SIN_PROBAR =
  "Si los datos no están bien, los correos de tus citas no saldrán y no recibirás un aviso. Puedes probarla después desde la ficha de la conexión.";

/** Texto para el cuerpo cuando el BFF no trae un resultado de la prueba (caída, permisos o límite). */
export const ERROR_PRUEBA_CORREO = "No se pudo hacer la prueba. Vuelve a intentar en unos minutos.";

/** Sin `remitente_libre` el proveedor solo deja enviar desde la cuenta o desde una dirección o dominio que verificaste. */
export function ayudaDeRemitente(p: ProveedorCorreo): string {
  return p.remitente_libre
    ? "El correo que verán tus clientes como remitente."
    : `Debe ser el de la cuenta o uno que ${p.nombre} tenga verificado: si no, el servidor lo rechaza.`;
}
