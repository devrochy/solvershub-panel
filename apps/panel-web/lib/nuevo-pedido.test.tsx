// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

import { NuevoPedido } from "@/app/(app)/comercio/pedidos/_components/nuevo-pedido";
import { FeedbackProviders } from "@/components/ui/providers";

// HU-MOS-01: el cajón «Nuevo pedido» manda la clave de idempotencia, nunca precios, y ofrece «Vender igual» solo tras un sin_stock.

const replace = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace, refresh: vi.fn(), prefetch: vi.fn(), back: vi.fn() }),
  usePathname: () => "/comercio/pedidos",
  useSearchParams: () => new URLSearchParams(),
}));

const CATALOGO = [
  { variantId: "v1", nombre: "Camisa · M", precio: 10000, stock: 5 },
  { variantId: "v2", nombre: "Gorra", precio: 4000, stock: 0 },
];

const fetchMock = vi.fn();
beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});
beforeEach(() => {
  fetchMock.mockReset();
  replace.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const abrir = () =>
  render(
    <FeedbackProviders>
      <NuevoPedido catalogo={CATALOGO} moneda="COP" alCerrar="/comercio/pedidos" />
    </FeedbackProviders>,
  );

function agregarCamisa() {
  fireEvent.change(screen.getByLabelText("Agregar un producto"), { target: { value: "v1" } });
}

describe("Nuevo pedido de mostrador", () => {
  it("no deja crear sin productos", () => {
    abrir();
    expect((screen.getByRole("button", { name: "Crear pedido" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("envía la clave de idempotencia y solo variante, cantidad, método y descuento", async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ id: "p1", public_order_number: "OC-0001" }), { status: 201 }));
    abrir();
    agregarCamisa();
    fireEvent.click(screen.getByRole("button", { name: "Crear pedido" }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/pack/commerce/orders");
    expect((init.headers as Record<string, string>)["Idempotency-Key"]).toMatch(/^[0-9a-f-]{36}$/);
    const cuerpo = JSON.parse(String(init.body));
    expect(cuerpo).toEqual({ items: [{ variant_id: "v1", quantity: 1 }], payment_method: "efectivo", discount: "0" });
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/comercio/pedidos?pedido=p1", { scroll: false }));
  });

  it("tras un sin_stock ofrece «Vender igual» con una clave nueva", async () => {
    fetchMock
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: "No hay stock suficiente.", code: "sin_stock" }), { status: 409 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: "p2", public_order_number: "OC-0002" }), { status: 201 }));
    abrir();
    agregarCamisa();
    expect(screen.queryByRole("button", { name: "Vender igual" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Crear pedido" }));
    fireEvent.click(await screen.findByRole("button", { name: "Vender igual" }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    const [a, b] = fetchMock.mock.calls.map(([, init]) => init as RequestInit);
    expect((a.headers as Record<string, string>)["Idempotency-Key"]).not.toBe((b.headers as Record<string, string>)["Idempotency-Key"]);
    expect(JSON.parse(String(b.body)).sell_without_stock).toBe(true);
  });
});
