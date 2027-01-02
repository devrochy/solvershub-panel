// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

import { AccesoDeConexion } from "@/app/(app)/connections/_components/acceso-de-conexion";
import { ConfirmProvider } from "@/components/ui/confirm";
import type { ContactoDeAcceso } from "@/lib/acceso-conexion";
import type { TipoDeFicha } from "@/lib/conexion-ficha";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh, replace: vi.fn() }),
}));

const fetchMock = vi.fn();

const CID = "6b3db189-5388-479c-9d32-7f4a30a273cf";
const CONTACTO: ContactoDeAcceso = { id: "k1", canal: "whatsapp", external_id: "whatsapp:+573001234567", etiqueta: "Yo" };

function json(cuerpo: unknown, status = 200) {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "Content-Type": "application/json" } });
}

function pantalla(parcial: Partial<React.ComponentProps<typeof AccesoDeConexion>> = {}) {
  return render(
    <ConfirmProvider>
      <AccesoDeConexion
        conexionId={CID}
        tipo={"whatsapp_meta" satisfies TipoDeFicha}
        acceso="restringido"
        contactos={[CONTACTO]}
        rechazos={[]}
        puedeAdministrar
        {...parcial}
      />
    </ConfirmProvider>,
  );
}

beforeEach(() => {
  fetchMock.mockReset();
  refresh.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pestaña Acceso (HU-PERS-04)", () => {
  it("restringida: muestra el modo y la lista con su etiqueta, con el número legible", () => {
    pantalla();
    expect(screen.getByText("Restringido")).toBeTruthy();
    expect(screen.getByText("+57 300 123 4567")).toBeTruthy();
    expect(screen.getByText("Yo")).toBeTruthy();
  });

  it("pública: ofrece restringir y no muestra lista ni rechazos", () => {
    pantalla({ acceso: "publico", contactos: [] });
    expect(screen.getByText("Público")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Restringir acceso" })).toBeTruthy();
    expect(screen.queryByText("Contactos autorizados")).toBeNull();
    expect(screen.queryByText("Intentos rechazados recientes")).toBeNull();
  });

  it("restringida sin contactos: avisa que nadie puede escribir y cómo agregar al primero", () => {
    pantalla({ contactos: [] });
    expect(screen.getByRole("status").textContent).toMatch(/Nadie puede escribirle a esta conexión todavía/);
    expect(screen.getByRole("status").textContent).toMatch(/Agrega el primer número/);
  });

  it("en Telegram o QR el aviso manda a generar un código y no pide un número", () => {
    pantalla({ tipo: "telegram", contactos: [] });
    expect(screen.getByRole("status").textContent).toMatch(/Genera un código/);
    expect(screen.queryByLabelText(/Número con indicativo/)).toBeNull();
    expect(screen.getByRole("button", { name: /Generar código de vínculo/ })).toBeTruthy();
  });

  it("agrega un número, lo manda tal cual a la API y refresca sin recargar", async () => {
    fetchMock.mockResolvedValue(json({ id: "k2" }, 201));
    pantalla({ contactos: [] });
    fireEvent.change(screen.getByLabelText(/Número con indicativo/), { target: { value: "+57 300 123 4567" } });
    fireEvent.change(screen.getByLabelText(/Etiqueta/), { target: { value: "Socio" } });
    fireEvent.click(screen.getByRole("button", { name: /Agregar/ }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`/api/connections/${CID}/access/contacts`);
    expect(init.method).toBe("POST");
    expect(JSON.parse(String(init.body))).toEqual({ numero: "+57 300 123 4567", etiqueta: "Socio" });
    await waitFor(() => expect(refresh).toHaveBeenCalled());
  });

  it("un número duplicado o inválido se explica junto al campo", async () => {
    fetchMock.mockResolvedValue(json({ error: "x", code: "contacto_duplicado" }, 409));
    pantalla();
    fireEvent.change(screen.getByLabelText(/Número con indicativo/), { target: { value: "+573001234567" } });
    fireEvent.click(screen.getByRole("button", { name: /Agregar/ }));
    await waitFor(() => expect(screen.getByText("Ese número ya está autorizado en esta conexión.")).toBeTruthy());
  });

  it("quitar un contacto pide confirmación antes de llamar a la API", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
    pantalla();
    fireEvent.click(screen.getByRole("button", { name: "Quitar +57 300 123 4567" }));
    expect(fetchMock).not.toHaveBeenCalled(); // primero la confirmación
    fireEvent.click(await screen.findByRole("button", { name: "Quitar" }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`/api/connections/${CID}/access/contacts/k1`);
    expect(init.method).toBe("DELETE");
  });

  it("Telegram: genera el código y lo muestra con su vencimiento y qué debe hacer la persona", async () => {
    fetchMock.mockResolvedValue(json({ codigo: "ABCD2345", expira_en_s: 600 }));
    pantalla({ tipo: "telegram", contactos: [] });
    fireEvent.click(screen.getByRole("button", { name: /Generar código de vínculo/ }));

    expect((await screen.findByTestId("acceso-codigo")).textContent).toBe("ABCD2345");
    expect(screen.getByText("Vence en 10 minutos")).toBeTruthy();
    expect(screen.getByText(/abra el bot en Telegram/)).toBeTruthy();
    expect(fetchMock.mock.calls[0]?.[0]).toBe(`/api/connections/${CID}/access/link-code`);
  });

  it("QR: la instrucción del código habla del número conectado", async () => {
    fetchMock.mockResolvedValue(json({ codigo: "ABCD2345", expira_en_s: 600 }));
    pantalla({ tipo: "whatsapp_waweb", contactos: [] });
    fireEvent.click(screen.getByRole("button", { name: /Generar código de vínculo/ }));
    expect(await screen.findByText(/número conectado/)).toBeTruthy();
  });

  it("rechazos recientes: canal, remitente y hora, sin contenido", () => {
    pantalla({
      rechazos: [{ canal: "whatsapp", remitente: "whatsapp:+573009990000", at: new Date().toISOString() }],
    });
    expect(screen.getByText("Intentos rechazados recientes")).toBeTruthy();
    expect(screen.getByText("+57 300 999 0000")).toBeTruthy();
    expect(screen.getByText("ahora")).toBeTruthy();
    expect(screen.getByText(/No se guarda lo que escribió/)).toBeTruthy();
  });

  it("sin rechazos lo dice en vez de dejar la sección vacía", () => {
    pantalla({ rechazos: [] });
    expect(screen.getByText("Sin intentos en los últimos 30 días.")).toBeTruthy();
  });

  it("chat web: no ofrece restringir y explica por qué", () => {
    pantalla({ tipo: "webchat", acceso: "publico", contactos: [] });
    expect(screen.getByText("Esta conexión no se puede restringir")).toBeTruthy();
    expect(screen.getByText(/visitante anónimo/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Restringir acceso" })).toBeNull();
  });

  it("quien no administra solo mira: sin botones de cambio, alta, baja ni código", () => {
    pantalla({ puedeAdministrar: false });
    expect(screen.queryByRole("button", { name: /Volver pública|Restringir acceso/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Quitar/ })).toBeNull();
    expect(screen.queryByLabelText(/Número con indicativo/)).toBeNull();
    expect(screen.getByText("+57 300 123 4567")).toBeTruthy(); // pero ve la lista
  });

  it("restringir pide confirmación y manda solo el modo", async () => {
    fetchMock.mockResolvedValue(json({ acceso: "restringido" }));
    pantalla({ acceso: "publico", contactos: [] });
    fireEvent.click(screen.getByRole("button", { name: "Restringir acceso" }));
    expect(fetchMock).not.toHaveBeenCalled();
    fireEvent.click(await screen.findByRole("button", { name: "Restringir" }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`/api/connections/${CID}/access`);
    expect(init.method).toBe("PUT");
    expect(JSON.parse(String(init.body))).toEqual({ acceso: "restringido" });
  });
});
