// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

import { FormularioAgenda } from "@/app/(app)/calendar/_components/formulario-agenda";
import { FichaCliente } from "@/components/domain/cliente/ficha-cliente";
import { FeedbackProviders } from "@/components/ui/providers";
import type { LeadDetail } from "@/lib/api/types";
import { leads } from "@/lib/testing/fixtures";
import { getToasts, resetToasts } from "@/lib/toast-store";

// panel#213: avisos que el cierre del formulario se llevaba por delante.

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), prefetch: vi.fn(), back: vi.fn() }),
  usePathname: () => "/leads",
  useSearchParams: () => new URLSearchParams(),
}));

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

const fetchMock = vi.fn();
beforeEach(() => {
  resetToasts();
  fetchMock.mockReset();
  fetchMock.mockImplementation(async () => new Response(JSON.stringify({ items: [], next_cursor: null, partial: false }), { status: 200 }));
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("avisos que no se veían", () => {
  it("crear una agenda avisa aunque el formulario se cierre", async () => {
    const onSaved = vi.fn();
    render(<FeedbackProviders><FormularioAgenda onSaved={onSaved} /></FeedbackProviders>);
    fireEvent.change(screen.getByLabelText(/^Nombre/), { target: { value: "Dra. Ana" } });
    fireEvent.click(screen.getByRole("button", { name: "Crear agenda" }));
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(getToasts()).toContainEqual(expect.objectContaining({ kind: "success", message: "Agenda creada." }));
  });

  it("un valor sin el nombre del dato (o al revés) se marca y no cierra la edición", async () => {
    const detalle = {
      id: "cli-1", cliente: "Ana", nombre: "Ana", canal: "webchat", identificador: "webchat:x", telefono: null, bot_paused: false, alta: null,
      conexiones: [], ultima_conversacion_id: null, datos: [], extras: {}, columns: [], perfil: leads.items[0].perfil, agentes: [], campos_perfil: [], editables: [],
    } as unknown as LeadDetail;
    render(<FeedbackProviders><FichaCliente detalle={detalle} closeHref="/leads" hrefBase="/leads" editarInicial /></FeedbackProviders>);
    const valor = screen.getByLabelText("Valor");
    fireEvent.change(valor, { target: { value: "El Sol" } });
    fireEvent.submit(valor.closest("form")!);
    expect(await screen.findByText("Escribe un nombre para el dato.")).toBeTruthy();
    fireEvent.change(valor, { target: { value: "" } });
    fireEvent.change(screen.getByLabelText("Dato"), { target: { value: "Empresa" } });
    fireEvent.submit(valor.closest("form")!);
    expect(await screen.findByText("Escribe el valor del dato.")).toBeTruthy();
    expect(fetchMock.mock.calls.some(([, init]) => (init as RequestInit | undefined)?.method === "PATCH")).toBe(false);
  });
});
