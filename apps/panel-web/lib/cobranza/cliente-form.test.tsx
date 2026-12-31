// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

import { FeedbackProviders } from "@/components/ui/providers";
import { violacionesGraves } from "@/lib/testing/axe";

// HU-COB-07: el formulario de cliente manda las dos direcciones y avisa si la ubicación está pendiente.
const refresh = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh, prefetch: vi.fn(), back: vi.fn() }),
  usePathname: () => "/collections/customers",
  useSearchParams: () => new URLSearchParams(),
}));

const fetchMock = vi.fn();
const CARTERAS = [{ id: "c1", nombre: "Centro" }];

beforeEach(() => {
  refresh.mockClear();
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

async function abrir(props: Record<string, unknown> = {}) {
  const { ClientFormDialog } = await import("@/app/(app)/collections/customers/_components/client-dialog");
  return render(
    <FeedbackProviders>
      <ClientFormDialog carteras={CARTERAS} defaultCarteraId="c1" abierto onAbiertoChange={() => {}} {...props} />
    </FeedbackProviders>,
  );
}

const campo = (nombre: string) => screen.getByLabelText(nombre) as HTMLInputElement;

describe("formulario de cliente de cobranza", () => {
  it("un cliente nuevo manda las dos direcciones para calcular la ruta", async () => {
    fetchMock.mockResolvedValue({ ok: true, status: 201, json: async () => ({}) });
    await abrir();
    expect(screen.getByText(/Con la dirección se calcula la ruta de cobro/)).toBeTruthy();
    fireEvent.change(campo("Nombre"), { target: { value: "Ana" } });
    fireEvent.change(campo("Dirección del negocio"), { target: { value: "Cra 7 #10-20, Chapinero, Bogotá" } });
    fireEvent.change(campo("Dirección del domicilio (opcional)"), { target: { value: "Calle 1 #2-3" } });
    fireEvent.click(screen.getByRole("button", { name: "Crear cliente" }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/pack/cobranza/clients");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body)).toMatchObject({
      nombre: "Ana",
      cartera_id: "c1",
      direccion_negocio: "Cra 7 #10-20, Chapinero, Bogotá",
      direccion_domicilio: "Calle 1 #2-3",
    });
    await waitFor(() => expect(refresh).toHaveBeenCalled());
  });

  it("al editar precarga la dirección y dice en qué estado está su ubicación", async () => {
    fetchMock.mockResolvedValue({ ok: true, status: 200, json: async () => ({}) });
    await abrir({
      cliente: {
        id: "k1", nombre: "Ana", apellido: "Pérez", telefono: "", tipo_documento: "", numero_documento: "", negocio: "",
        cartera: "Centro", cartera_id: "c1", tope_maximo_deuda: 0, color_riesgo: "blanco",
        direccion_negocio: "Cra 7 #10-20", geo_estado: "pendiente",
      },
      defaultCarteraId: undefined,
    });
    expect(campo("Dirección del negocio").value).toBe("Cra 7 #10-20");
    expect(screen.getByText(/Ubicación: /)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(fetchMock.mock.calls[0][0]).toBe("/api/pack/cobranza/clients/k1");
    expect(fetchMock.mock.calls[0][1].method).toBe("PUT");
  });

  it("si el servidor rechaza el cliente muestra su motivo y no cierra", async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 400, json: async () => ({ error: "Teléfono duplicado" }) });
    await abrir();
    fireEvent.change(campo("Nombre"), { target: { value: "Ana" } });
    fireEvent.click(screen.getByRole("button", { name: "Crear cliente" }));
    await waitFor(() => expect(screen.getByText("Teléfono duplicado")).toBeTruthy());
    expect(refresh).not.toHaveBeenCalled();
  });

  it("el formulario no tiene violaciones de accesibilidad graves", async () => {
    await abrir();
    expect(await violacionesGraves(document.body)).toEqual([]);
  });
});
