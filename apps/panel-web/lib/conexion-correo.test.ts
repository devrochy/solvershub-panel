import { describe, expect, it } from "vitest";

import {
  ayudaDeRemitente,
  conPuerto,
  conUsuario,
  cuerpoDeGuardado,
  cuerpoDePrueba,
  datosIniciales,
  erroresDeDatos,
  esProveedorLibre,
  huellaDePrueba,
  limpiaContrasena,
  pasoParaCorregir,
  type ProveedorCorreo,
} from "./conexion-correo";
import { conTextos } from "@/lib/testing/textos";

const GMAIL: ProveedorCorreo = {
  id: "gmail",
  nombre: "Gmail",
  host: "smtp.gmail.com",
  port: 465,
  security: "ssl",
  usuario: "Tu correo de Gmail completo.",
  usuario_literal: null,
  contrasena: "Una contraseña de aplicación.",
  pasos: [{ texto: "Activa la verificación en dos pasos.", enlace: "https://myaccount.google.com" }],
  aviso: "",
  remitente_libre: false,
  host_editable: false,
  docs_url: "",
  revisado_el: "2026-11-29",
};
const SENDGRID: ProveedorCorreo = { ...GMAIL, id: "sendgrid", nombre: "SendGrid", host: "smtp.sendgrid.net", port: 587, security: "starttls", usuario_literal: "apikey" };
const OTRO: ProveedorCorreo = { ...GMAIL, id: "otro", nombre: "Otro", host: "", port: null, security: null };

describe("asistente de correo: datos de partida", () => {
  it("un proveedor del catálogo llega con servidor, puerto y seguridad llenos", () => {
    const d = datosIniciales(GMAIL);
    expect(d).toMatchObject({ host: "smtp.gmail.com", port: "465", security: "ssl", usuario: "", contrasena: "" });
    expect(esProveedorLibre(GMAIL)).toBe(false);
  });

  it("con usuario literal (SendGrid) el usuario ya va escrito", () => {
    expect(datosIniciales(SENDGRID).usuario).toBe("apikey");
  });

  it("«Otro» llega vacío y es libre", () => {
    expect(datosIniciales(OTRO)).toMatchObject({ host: "", port: "", security: "" });
    expect(esProveedorLibre(OTRO)).toBe(true);
  });

  it("el remitente sigue al usuario mientras sea un correo y no se haya tocado", () => {
    let d = datosIniciales(GMAIL);
    d = conUsuario(d, "ventas@gmail.com");
    expect(d.remitente).toBe("ventas@gmail.com");
    d = { ...d, remitente: "otro@negocio.com", remitenteEditado: true };
    expect(conUsuario(d, "ventas2@gmail.com").remitente).toBe("otro@negocio.com");
  });

  it("un usuario que no es correo (Brevo) no llena el remitente", () => {
    expect(conUsuario(datosIniciales(SENDGRID), "apikey").remitente).toBe("");
  });

  it("al escribir 465 o 587 propone la seguridad usual, sin pisar la ya elegida", () => {
    expect(conPuerto(datosIniciales(OTRO), "465").security).toBe("ssl");
    expect(conPuerto(datosIniciales(OTRO), "587").security).toBe("starttls");
    expect(conPuerto({ ...datosIniciales(OTRO), security: "starttls" }, "465").security).toBe("starttls");
  });
});

describe("asistente de correo: validación y cuerpos", () => {
  const completos = conTextos(() => ({ ...datosIniciales(GMAIL), usuario: "ventas@gmail.com", contrasena: "abcd efgh", remitente: "ventas@gmail.com" }));

  it("con todo lleno no hay errores", () => {
    expect(erroresDeDatos(completos)).toEqual({});
  });

  it("pide lo que falta, con el texto para el dueño", () => {
    const e = erroresDeDatos({ ...datosIniciales(OTRO), nombre: "" });
    expect(Object.keys(e).sort()).toEqual(["contrasena", "host", "nombre", "port", "remitente", "security", "usuario"]);
    expect(erroresDeDatos({ ...completos, port: "80" }).port).toMatch(/465/);
    expect(erroresDeDatos({ ...completos, remitente: "ventas" }).remitente).toMatch(/correo/);
  });

  it("el cuerpo de la prueba no lleva destinatario y manda el puerto como número", () => {
    expect(cuerpoDePrueba(completos)).toEqual({
      host: "smtp.gmail.com",
      port: 465,
      security: "ssl",
      username: "ventas@gmail.com",
      password: "abcd efgh",
      from_address: "ventas@gmail.com",
    });
  });

  it("el guardado manda el tipo, el nombre y los mismos valores, sin use_tls", () => {
    const c = cuerpoDeGuardado(completos);
    expect(c.type_id).toBe("email_smtp");
    expect(c.label).toBe("Correo de Gmail");
    expect(c.values).toEqual(cuerpoDePrueba(completos));
    expect(c.values).not.toHaveProperty("use_tls");
  });

  it("la huella cambia si cambia cualquier dato probado", () => {
    expect(huellaDePrueba(completos)).not.toBe(huellaDePrueba({ ...completos, contrasena: "otra" }));
    expect(huellaDePrueba(completos)).toBe(huellaDePrueba({ ...completos, nombre: "Otro nombre" }));
  });
});

describe("asistente de correo: errores de la prueba", () => {
  it("solo los errores de autenticación vacían la contraseña", () => {
    expect(limpiaContrasena("auth_invalida")).toBe(true);
    expect(limpiaContrasena("auth_requiere_app_password")).toBe(true);
    expect(limpiaContrasena("host_no_resuelve")).toBe(false);
  });

  it("cada código lleva al paso que lo corrige", () => {
    expect(pasoParaCorregir("auth_requiere_app_password")).toBe("guia");
    expect(pasoParaCorregir("puerto_bloqueado")).toBe("guia");
    expect(pasoParaCorregir("tls_fallo")).toBe("datos");
    expect(pasoParaCorregir("remitente_rechazado")).toBe("datos");
    expect(pasoParaCorregir("tiempo_agotado")).toBeNull();
    expect(pasoParaCorregir("demasiadas_pruebas")).toBeNull();
  });

  it("avisa cuando el proveedor exige un remitente verificado", () => {
    expect(ayudaDeRemitente(GMAIL)).toMatch(/verificado/);
    expect(ayudaDeRemitente({ ...GMAIL, remitente_libre: true })).not.toMatch(/verificado/);
  });
});
