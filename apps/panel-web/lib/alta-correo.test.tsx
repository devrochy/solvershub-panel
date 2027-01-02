// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

import { violacionesGraves } from "@/lib/testing/axe";
import { ConfirmProvider } from "@/components/ui/confirm";
import type { ProveedorCorreo } from "@/lib/conexion-correo";

import { AltaCorreo } from "@/app/(app)/connections/_components/correo/alta-correo";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh, replace: vi.fn() }) }));

const base: ProveedorCorreo = {
  id: "gmail",
  nombre: "Gmail",
  host: "smtp.gmail.com",
  port: 465,
  security: "ssl",
  usuario: "Tu correo de Gmail completo (tunombre@gmail.com).",
  usuario_literal: null,
  contrasena: "Una contraseña de aplicación de 16 letras.",
  pasos: [
    { texto: "Activa la verificación en dos pasos.", enlace: "https://myaccount.google.com/two-step" },
    { texto: "Crea una contraseña de aplicación." },
  ],
  aviso: "Gmail no acepta la contraseña normal.",
  remitente_libre: false,
  host_editable: false,
  docs_url: "https://support.google.com/mail/answer/7126229",
  revisado_el: "2026-11-29",
};
const PROVEEDORES: ProveedorCorreo[] = [
  base,
  { ...base, id: "sendgrid", nombre: "SendGrid", host: "smtp.sendgrid.net", port: 587, security: "starttls", usuario: "La palabra apikey, tal cual.", usuario_literal: "apikey" },
  { ...base, id: "otro", nombre: "Otro", host: "", port: null, security: null },
];

const json = (cuerpo: unknown, status = 200) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { "Content-Type": "application/json" } });

class ResizeObserverFalso {
  observe() {}
  unobserve() {}
  disconnect() {}
}

const fetchMock = vi.fn();
const onConectada = vi.fn();

function responder(prueba: () => Response, guardar: () => Response = () => new Response(null, { status: 204 })) {
  fetchMock.mockImplementation((url: string) => {
    if (url.endsWith("/email-providers")) return Promise.resolve(json({ providers: PROVEEDORES }));
    if (url.endsWith("/email_smtp/test")) {
      return Promise.resolve(prueba());
    }
    if (url.endsWith("/manual")) return Promise.resolve(guardar());
    return Promise.resolve(json({}, 404));
  });
}

beforeEach(() => {
  fetchMock.mockReset();
  refresh.mockReset();
  onConectada.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("ResizeObserver", ResizeObserverFalso);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function montar() {
  render(
    <ConfirmProvider>
      <AltaCorreo onConectada={onConectada} />
    </ConfirmProvider>,
  );
}

async function hastaDatos(proveedor = "Gmail") {
  montar();
  fireEvent.click(await screen.findByRole("button", { name: new RegExp(proveedor) }));
  fireEvent.click(await screen.findByRole("button", { name: "Ya lo tengo, seguir" }));
  await screen.findByRole("heading", { name: new RegExp(`Tus datos de ${proveedor}`) });
}

function llenar(usuario: string, contrasena: string) {
  fireEvent.change(screen.getByLabelText(/^Usuario/), { target: { value: usuario } });
  fireEvent.change(screen.getByLabelText(/^Contraseña/), { target: { value: contrasena } });
}

async function hastaProbar() {
  await hastaDatos();
  llenar("ventas@gmail.com", "abcd efgh ijkl mnop");
  fireEvent.click(screen.getByRole("button", { name: "Seguir a la prueba" }));
  await screen.findByRole("heading", { name: "Probemos la conexión" });
}

describe("asistente de correo (HU-CONN-31)", () => {
  it("muestra las tarjetas del catálogo y elegir una abre su guía con enlaces en pestaña nueva", async () => {
    responder(() => json({}));
    montar();
    expect(await screen.findByRole("button", { name: /SendGrid/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Otro/ })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Gmail/ }));
    await screen.findByRole("heading", { name: /prepara tu cuenta de Gmail/ });
    const enlace = screen.getByRole("link", { name: /Abrir la página de Gmail/ });
    expect(enlace.getAttribute("target")).toBe("_blank");
    expect(enlace.getAttribute("rel")).toContain("noopener");
    expect(screen.getByText("Activa la verificación en dos pasos.")).toBeTruthy();
  });

  it("el paso actual lleva aria-current=step", async () => {
    responder(() => json({}));
    montar();
    await screen.findByRole("button", { name: /Gmail/ });
    const actual = document.querySelector('[aria-current="step"]');
    expect(actual?.textContent).toContain("Proveedor");
  });

  it("SendGrid muestra el usuario literal apikey con botón de copiar y lo deja puesto", async () => {
    responder(() => json({}));
    montar();
    fireEvent.click(await screen.findByRole("button", { name: /SendGrid/ }));
    await screen.findByRole("heading", { name: /SendGrid/ });
    expect(screen.getByText("apikey", { selector: "code" })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Copiar «apikey»/ })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Ya lo tengo, seguir" }));
    const usuario = (await screen.findByLabelText(/^Usuario/)) as HTMLInputElement;
    expect(usuario.value).toBe("apikey");
  });

  it("servidor, puerto y seguridad vienen llenos y plegados en Ajustes avanzados", async () => {
    responder(() => json({}));
    await hastaDatos();
    const avanzados = document.querySelector("details") as HTMLDetailsElement;
    expect(avanzados.open).toBe(false);
    expect(avanzados.textContent).toContain("smtp.gmail.com");
    expect((screen.getByLabelText(/Servidor SMTP/) as HTMLInputElement).value).toBe("smtp.gmail.com");
    expect((screen.getByLabelText(/Puerto/) as HTMLInputElement).value).toBe("465");
    // El remitente sigue al usuario y se avisa que Gmail pide uno verificado.
    fireEvent.change(screen.getByLabelText(/^Usuario/), { target: { value: "ventas@gmail.com" } });
    expect((screen.getByLabelText(/Correo remitente/) as HTMLInputElement).value).toBe("ventas@gmail.com");
  });

  it("«Otro» abre los ajustes avanzados porque no trae nada", async () => {
    responder(() => json({}));
    montar();
    fireEvent.click(await screen.findByRole("button", { name: /Otro/ }));
    fireEvent.click(await screen.findByRole("button", { name: "Ya lo tengo, seguir" }));
    await screen.findByRole("heading", { name: /Tus datos de Otro/ });
    expect((document.querySelector("details") as HTMLDetailsElement).open).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Seguir a la prueba" }));
    expect(await screen.findByText(/Elige SSL o STARTTLS/)).toBeTruthy();
  });

  it("no pasa a la prueba con datos incompletos", async () => {
    responder(() => json({}));
    await hastaDatos();
    fireEvent.click(screen.getByRole("button", { name: "Seguir a la prueba" }));
    expect(await screen.findByText(/Escribe el usuario que te dio tu proveedor/)).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Probemos la conexión" })).toBeNull();
  });

  it("probar con éxito habilita «Guardar y activar» y lo guarda con los valores probados", async () => {
    responder(() => json({ ok: true, codigo: "ok", mensaje: "Conexión correcta: te enviamos un correo de prueba." }));
    await hastaProbar();
    const guardar = screen.getByRole("button", { name: "Guardar y activar" }) as HTMLButtonElement;
    expect(guardar.disabled).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Probar conexión" }));
    await screen.findByText("Llegó");
    await waitFor(() => expect(guardar.disabled).toBe(false));
    await waitFor(() => expect(document.activeElement).toBe(guardar));
    expect(screen.queryByRole("button", { name: "Guardar sin probar" })).toBeNull();

    fireEvent.click(guardar);
    await waitFor(() => expect(onConectada).toHaveBeenCalled());
    const llamada = fetchMock.mock.calls.find(([url]) => String(url).endsWith("/manual"));
    expect(JSON.parse(llamada?.[1].body)).toEqual({
      type_id: "email_smtp",
      label: "Correo de Gmail",
      values: {
        host: "smtp.gmail.com",
        port: 465,
        security: "ssl",
        username: "ventas@gmail.com",
        password: "abcd efgh ijkl mnop",
        from_address: "ventas@gmail.com",
      },
    });
    expect(refresh).toHaveBeenCalled();
  });

  it("un error de contraseña muestra el texto del backend, vacía la contraseña y ofrece la guía", async () => {
    responder(() =>
      json({ ok: false, codigo: "auth_requiere_app_password", mensaje: "Este proveedor no acepta tu contraseña normal." }),
    );
    await hastaProbar();
    fireEvent.click(screen.getByRole("button", { name: "Probar conexión" }));
    expect(await screen.findByText("Este proveedor no acepta tu contraseña normal.")).toBeTruthy();
    expect(screen.getByText("Hace falta una contraseña de aplicación")).toBeTruthy();
    expect(screen.getByText(/borramos la contraseña/)).toBeTruthy();
    // Sin contraseña, hay que escribirla otra vez antes de volver a probar.
    expect((screen.getByRole("button", { name: "Probar conexión" }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: "Guardar y activar" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Ver la guía de Gmail" }));
    await screen.findByRole("heading", { name: /prepara tu cuenta de Gmail/ });
  });

  it("un error que no es de contraseña conserva lo escrito y devuelve el foco a «Probar conexión»", async () => {
    responder(() => json({ ok: false, codigo: "host_no_resuelve", mensaje: "No encontramos ese servidor." }));
    await hastaProbar();
    fireEvent.click(screen.getByRole("button", { name: "Probar conexión" }));
    await screen.findByText("No encontramos ese servidor.");
    const probar = screen.getByRole("button", { name: "Probar conexión" }) as HTMLButtonElement;
    await waitFor(() => expect(document.activeElement).toBe(probar));
    fireEvent.click(screen.getByRole("button", { name: "Revisar los datos" }));
    await screen.findByRole("heading", { name: /Tus datos de Gmail/ });
    expect((screen.getByLabelText(/^Usuario/) as HTMLInputElement).value).toBe("ventas@gmail.com");
    expect((screen.getByLabelText(/^Contraseña/) as HTMLInputElement).value).toBe("abcd efgh ijkl mnop");
  });

  it("el resultado de la prueba se anuncia en una región de estado", async () => {
    responder(() => json({ ok: false, codigo: "tls_fallo", mensaje: "Falló la conexión segura." }));
    await hastaProbar();
    fireEvent.click(screen.getByRole("button", { name: "Probar conexión" }));
    const mensaje = await screen.findByText("Falló la conexión segura.");
    expect(mensaje.closest('[role="status"]')).toBeTruthy();
  });

  it("el límite de pruebas (429) se muestra como resultado, no como caída", async () => {
    responder(() => json({ ok: false, codigo: "demasiadas_pruebas", mensaje: "Hiciste muchas pruebas seguidas." }, 429));
    await hastaProbar();
    fireEvent.click(screen.getByRole("button", { name: "Probar conexión" }));
    expect(await screen.findByText("Demasiadas pruebas seguidas")).toBeTruthy();
  });

  it("«Guardar sin probar» pide confirmar y guarda solo si se confirma", async () => {
    responder(() => json({ ok: false, codigo: "tiempo_agotado", mensaje: "El servidor tardó demasiado." }));
    await hastaProbar();
    fireEvent.click(screen.getByRole("button", { name: "Guardar sin probar" }));
    const dialogo = await screen.findByRole("alertdialog");
    expect(dialogo.textContent).toContain("no saldrán");
    fireEvent.click(screen.getByRole("button", { name: "Seguir probando" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    expect(fetchMock.mock.calls.some(([url]) => String(url).endsWith("/manual"))).toBe(false);

    fireEvent.click(screen.getByRole("button", { name: "Guardar sin probar" }));
    await screen.findByRole("alertdialog");
    fireEvent.click(screen.getByRole("button", { name: "Entiendo, guardar sin probar" }));
    await waitFor(() => expect(onConectada).toHaveBeenCalled());
  });

  it("cambiar un dato después de probar invalida la prueba", async () => {
    responder(() => json({ ok: true, codigo: "ok", mensaje: "Conexión correcta." }));
    await hastaProbar();
    fireEvent.click(screen.getByRole("button", { name: "Probar conexión" }));
    await screen.findByText("Llegó");
    fireEvent.click(screen.getByRole("button", { name: /Paso 3: Datos/ }));
    await screen.findByRole("heading", { name: /Tus datos de Gmail/ });
    fireEvent.change(screen.getByLabelText(/^Contraseña/), { target: { value: "otra clave" } });
    fireEvent.click(screen.getByRole("button", { name: "Seguir a la prueba" }));
    await screen.findByRole("heading", { name: "Probemos la conexión" });
    expect(screen.queryByText("Llegó")).toBeNull();
    expect((screen.getByRole("button", { name: "Guardar y activar" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("un error del guardado se muestra en el paso y no cierra el asistente", async () => {
    responder(
      () => json({ ok: true, codigo: "ok", mensaje: "Conexión correcta." }),
      () => json({ error: "Faltan campos: password", code: "missing_fields" }, 400),
    );
    await hastaProbar();
    fireEvent.click(screen.getByRole("button", { name: "Probar conexión" }));
    await screen.findByText("Llegó");
    const guardar = screen.getByRole("button", { name: "Guardar y activar" });
    await waitFor(() => expect((guardar as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(guardar);
    expect(await screen.findByText("Faltan campos: password")).toBeTruthy();
    expect(onConectada).not.toHaveBeenCalled();
  });

  it("ningún paso tiene violaciones graves de accesibilidad (axe)", async () => {
    responder(() => json({ ok: false, codigo: "tls_fallo", mensaje: "Falló la conexión segura." }));
    const { container } = render(
      <ConfirmProvider>
        <AltaCorreo onConectada={onConectada} />
      </ConfirmProvider>,
    );
    fireEvent.click(await screen.findByRole("button", { name: /SendGrid/ }));
    expect(await violacionesGraves(container)).toEqual([]);
    await screen.findByRole("heading", { name: /SendGrid/ });
    expect(await violacionesGraves(container)).toEqual([]);
    fireEvent.click(screen.getByRole("button", { name: "Ya lo tengo, seguir" }));
    await screen.findByRole("heading", { name: /Tus datos de SendGrid/ });
    expect(await violacionesGraves(container)).toEqual([]);
    llenar("apikey", "SG.clave");
    fireEvent.change(screen.getByLabelText(/Correo remitente/), { target: { value: "citas@negocio.co" } });
    fireEvent.click(screen.getByRole("button", { name: "Seguir a la prueba" }));
    await screen.findByRole("heading", { name: "Probemos la conexión" });
    fireEvent.click(screen.getByRole("button", { name: "Probar conexión" }));
    await screen.findByText("Falló la conexión segura.");
    expect(await violacionesGraves(container)).toEqual([]);
  });
});
