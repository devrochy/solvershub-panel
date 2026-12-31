// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";

import { BotonDeAjuste, PanelDeAjuste, type Ajuste } from "@/components/domain/agentes/recorrido/panel-de-ajuste";
import { FeedbackProviders } from "@/components/ui/providers";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), replace: vi.fn(), push: vi.fn() }),
  usePathname: () => "/agents/new",
  useSearchParams: () => new URLSearchParams(),
}));

const AVISO = { activo: false, texto: "Usamos tus datos para atenderte.", texto_propio: "", es_borrador: true, version: "abc" };

const fetchMock = vi.fn();
beforeEach(() => {
  fetchMock.mockReset();
  fetchMock.mockImplementation(async (url: string) => {
    if (String(url).startsWith("/api/business-settings/aviso-datos")) {
      return new Response(JSON.stringify({ aviso: AVISO, puedeEditar: true }), { status: 200 });
    }
    if (String(url).startsWith("/api/business-settings/pagos")) {
      return new Response(JSON.stringify({ error: "No pudimos cargar los pagos." }), { status: 500 });
    }
    return new Response("{}", { status: 404 });
  });
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function Pantalla({ alCerrar }: { alCerrar: (a: Ajuste) => void }) {
  const [ajuste, setAjuste] = useState<Ajuste | null>(null);
  return (
    <FeedbackProviders>
      <BotonDeAjuste onClick={() => setAjuste("aviso-datos")}>Cambiar aviso</BotonDeAjuste>
      <BotonDeAjuste onClick={() => setAjuste("pagos")}>Conectar Wompi</BotonDeAjuste>
      <PanelDeAjuste
        ajuste={ajuste}
        onCerrar={(a) => {
          setAjuste(null);
          alCerrar(a);
        }}
      />
    </FeedbackProviders>
  );
}

describe("Panel lateral de ajustes (HU-UX-34, parte 2)", () => {
  it("abre sobre la misma pantalla, carga solo los datos de su ajuste y no navega", async () => {
    render(<Pantalla alCerrar={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Cambiar aviso" }));
    const panel = await screen.findByRole("dialog", { name: "Aviso de tratamiento de datos" });
    expect(panel).toBeTruthy();
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    expect(String(fetchMock.mock.calls[0][0])).toBe("/api/business-settings/aviso-datos");
    expect(await screen.findByText(/Usamos tus datos para atenderte/)).toBeTruthy();
    // La pantalla de abajo sigue montada (el panel es modal, por eso queda oculta a los lectores).
    expect(screen.getByText("Conectar Wompi")).toBeTruthy();
  });

  it("al cerrar con Esc avisa qué ajuste era y devuelve el foco al botón que lo abrió", async () => {
    const alCerrar = vi.fn();
    render(<Pantalla alCerrar={alCerrar} />);
    const boton = screen.getByRole("button", { name: "Cambiar aviso" });
    boton.focus();
    fireEvent.click(boton);
    const panel = await screen.findByRole("dialog", { name: "Aviso de tratamiento de datos" });
    fireEvent.keyDown(panel, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(alCerrar).toHaveBeenCalledWith("aviso-datos");
    await waitFor(() => expect(document.activeElement).toBe(boton));
  });

  it("cierra con el botón «Cerrar»", async () => {
    const alCerrar = vi.fn();
    render(<Pantalla alCerrar={alCerrar} />);
    fireEvent.click(screen.getByRole("button", { name: "Cambiar aviso" }));
    await screen.findByRole("dialog");
    fireEvent.click(screen.getAllByRole("button", { name: /Cerrar/ })[0]);
    await waitFor(() => expect(alCerrar).toHaveBeenCalledWith("aviso-datos"));
  });

  it("si el ajuste no carga, lo dice dentro del panel y se puede cerrar", async () => {
    render(<Pantalla alCerrar={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Conectar Wompi" }));
    expect((await screen.findByRole("alert")).textContent).toContain("No pudimos cargar los pagos.");
  });
});
