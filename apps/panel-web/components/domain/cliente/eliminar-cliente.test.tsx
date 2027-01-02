// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

import { AccionesDeFila } from "@/app/(app)/leads/_components/acciones-de-fila";
import { ConfirmProvider } from "@/components/ui/confirm";
import type { LeadRow } from "@/lib/api/types";
import { getToasts, resetToasts } from "@/lib/toast-store";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), refresh, push: vi.fn() }),
}));

const fetchMock = vi.fn();

beforeEach(() => {
  refresh.mockReset();
  fetchMock.mockReset();
  resetToasts();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  window.HTMLElement.prototype.hasPointerCapture = () => false;
  window.HTMLElement.prototype.scrollIntoView = () => undefined;
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

// Sin teléfono: el menú solo existe por el permiso de eliminar.
const lead = { id: "c1", perfil: { nombre_visible: "Ana" } } as unknown as LeadRow;

function pintar(puedeEliminar: boolean) {
  render(
    <ConfirmProvider>
      <AccionesDeFila lead={lead} puedeEnviar={false} puedeEliminar={puedeEliminar} />
    </ConfirmProvider>,
  );
}

async function pedirEliminar() {
  fireEvent.keyDown(screen.getByRole("button", { name: "Más acciones de Ana" }), { key: "Enter" });
  fireEvent.click(await screen.findByRole("menuitem", { name: "Eliminar" }));
  await screen.findByText("¿Eliminar a Ana?");
}

describe("eliminar un cliente desde la lista", () => {
  it("sin permiso no ofrece la acción", () => {
    pintar(false);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("confirma, elimina y refresca la lista", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
    pintar(true);
    await pedirEliminar();
    expect(fetchMock).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Eliminar cliente" }));
    await waitFor(() => expect(refresh).toHaveBeenCalled());
    expect(fetchMock).toHaveBeenCalledWith("/api/leads/c1", { method: "DELETE" });
  });

  it("si un módulo lo frena, muestra el motivo y no refresca", async () => {
    const error = "No se puede eliminar todavía: tiene una cita agendada.";
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ error }), { status: 409 }));
    pintar(true);
    await pedirEliminar();
    fireEvent.click(screen.getByRole("button", { name: "Eliminar cliente" }));
    await waitFor(() => expect(JSON.stringify(getToasts())).toContain(error));
    expect(refresh).not.toHaveBeenCalled();
  });
});
