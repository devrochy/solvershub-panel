// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

import { PedidoAbierto } from "@/app/(app)/commerce/orders/_components/pedido-abierto";
import { FeedbackProviders } from "@/components/ui/providers";
import type { Order } from "@/lib/api/types";
import { cambiosDelPedido, etiquetaDelPedido, explicacionDeConfirmar, sePuedeDespachar } from "@/lib/confirmar-pedido";
import { violacionesGraves } from "@/lib/testing/axe";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh, replace: vi.fn(), push: vi.fn() }) }));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  refresh.mockClear();
});

const pedido = (campos: Partial<Order> = {}): Order => ({
  id: "o-1",
  public_order_number: "T-7",
  customer_id: "c-1",
  customer_name: "Ana Pérez",
  total: 50_000,
  status: "abierto",
  payment_status: "pendiente",
  payment_method: "efectivo_contraentrega",
  delivery_method: "domicilio",
  delivery_full_name: "Ana Pérez",
  delivery_address: "Calle 1",
  created_at: "2026-12-27T15:00:00Z",
  line_items: [{ name: "Café", quantity: 2, unit_price: 25_000 }],
  origin: "tienda",
  awaiting_confirmation: true,
  can_reopen_and_confirm: false,
  ...campos,
});
const vencido = { status: "expirado", awaiting_confirmation: false, can_reopen_and_confirm: true, status_reason: "Venció sin pago ni confirmación" };

function montar(p: Order, puede = true) {
  return render(
    <FeedbackProviders>
      <PedidoAbierto pedido={p} moneda="COP" hrefFicha={null} alCerrar="/commerce/orders" puedeRevisarPagos={puede} />
    </FeedbackProviders>,
  );
}

function servidor(status: number, cuerpo: unknown = {}) {
  const fetch = vi.fn<typeof globalThis.fetch>(async () => new Response(status === 204 ? null : JSON.stringify(cuerpo), { status }));
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

const acciones = (campos: Partial<Order>) => cambiosDelPedido(pedido({ awaiting_confirmation: false, ...campos })).map((c) => c.estado);

describe("qué se le ofrece al negocio", () => {
  it("solo ofrece los cambios que el servidor acepta en un pedido de la tienda", () => {
    expect(acciones({ awaiting_confirmation: true })).toEqual([]);
    expect(acciones({ confirmed_at: "2026-12-27T16:00:00Z" })).toEqual(["entregado", "cancelado"]);
    expect(acciones({ payment_method: "pago_en_linea" })).toEqual(["cancelado"]);
    expect(acciones({ status: "despachado" })).toEqual(["cancelado"]);
    expect(acciones({ status: "entregado" })).toEqual([]);
    expect(acciones({ status: "cancelado" })).toEqual(["abierto"]);
    expect(acciones({ status: "cancelado", payment_status: "devuelto" })).toEqual([]);
    expect(acciones(vencido)).toEqual([]);
  });

  it("los demás orígenes conservan sus cambios", () => {
    expect(acciones({ origin: "agente" })).toEqual(["entregado", "cancelado", "expirado"]);
    expect(sePuedeDespachar(pedido({ origin: "agente" }))).toBe(true);
    expect(sePuedeDespachar(pedido())).toBe(false);
  });

  it("uno entregado no se cancela ni vence: se devuelve", () => {
    for (const origin of ["agente", "mostrador"] as const) expect(acciones({ origin, status: "entregado" })).toEqual(["abierto", "despachado"]);
  });

  it("con el pago devuelto no ofrece reabrir, venga de donde venga", () => {
    for (const origin of ["agente", "mostrador"] as const) {
      expect(acciones({ origin, status: "cancelado", payment_status: "devuelto" })).toEqual([]);
      expect(acciones({ origin, status: "expirado", payment_status: "devuelto" })).toEqual([]);
    }
    expect(acciones({ origin: "agente", status: "cancelado" })).toEqual(["abierto", "despachado", "entregado"]);
    // El servidor solo impide reabrir: uno entregado con el pago devuelto conserva sus cambios.
    expect(acciones({ origin: "agente", status: "entregado", payment_status: "devuelto" })).toContain("abierto");
  });

  it("dice «Por confirmar» y hasta cuándo", () => {
    const ahora = new Date("2026-12-27T17:00:00Z");
    expect(etiquetaDelPedido(pedido()).label).toBe("Por confirmar");
    expect(etiquetaDelPedido(pedido({ awaiting_confirmation: false })).label).toBe("Por despachar");
    expect(explicacionDeConfirmar(pedido({ expires_at: "2026-12-28T15:00:00Z" }), ahora)).toMatch(/hasta mañana a las 10:00/);
    expect(explicacionDeConfirmar(pedido({ expires_at: "2026-12-27T19:00:00Z" }), ahora)).toMatch(/hasta hoy a las 2:00/);
    expect(explicacionDeConfirmar(pedido({ expires_at: "2026-12-27T16:00:00Z" }), ahora)).toContain("ya pasó");
  });
});

describe("el pedido abierto", () => {
  it("confirma y refresca; no deja despachar antes", async () => {
    const fetch = servidor(200);
    montar(pedido());
    expect(screen.queryByRole("button", { name: "Marcar como despachado" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Confirmar pedido" }));
    await waitFor(() => expect(refresh).toHaveBeenCalled());
    expect(fetch.mock.calls[0][0]).toBe("/api/pack/commerce/orders/o-1/confirm");
    expect(JSON.parse(String(fetch.mock.calls[0][1]?.body))).toEqual({ reabrir: false });
  });

  it("rechazar exige el motivo y lo envía", async () => {
    const fetch = servidor(204);
    montar(pedido());
    fireEvent.click(screen.getByRole("button", { name: "Rechazar pedido" }));
    const enviar = screen.getByRole("button", { name: "Rechazar pedido" }) as HTMLButtonElement;
    expect(enviar.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText("Motivo"), { target: { value: " No llegamos allá " } });
    fireEvent.click(enviar);
    await waitFor(() => expect(refresh).toHaveBeenCalled());
    expect(JSON.parse(String(fetch.mock.calls[0][1]?.body))).toEqual({ status: "cancelado", motivo: "No llegamos allá" });
  });

  it("si venció mientras tanto, lo explica y se pone al día", async () => {
    servidor(409, { error: "Este pedido ya venció y sus productos volvieron al inventario.", code: "order_expired" });
    montar(pedido());
    fireEvent.click(screen.getByRole("button", { name: "Confirmar pedido" }));
    expect(await screen.findByText(/ya venció y sus productos/)).toBeTruthy();
    expect(refresh).toHaveBeenCalled();
  });

  it("uno vencido se reabre y confirma en un paso, y sin unidades dice por qué no", async () => {
    const fetch = servidor(409, { error: "Ya no hay unidades suficientes para reabrir este pedido.", code: "out_of_stock" });
    montar(pedido(vencido));
    expect(screen.queryByRole("button", { name: "Rechazar pedido" })).toBeNull();
    expect(screen.getByText(/Motivo del cierre/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Reabrir y confirmar" }));
    expect(await screen.findByText(/Ya no hay unidades/)).toBeTruthy();
    expect(JSON.parse(String(fetch.mock.calls[0][1]?.body))).toEqual({ reabrir: true });
  });

  it("quien solo puede mirar no ve cómo confirmar ni rechazar", () => {
    montar(pedido(), false);
    expect(screen.queryByRole("button", { name: /Confirmar|Rechazar/ })).toBeNull();
    expect(screen.getByText("Por confirmar")).toBeTruthy();
  });

  it("no tiene fallas graves de accesibilidad", async () => {
    const { baseElement } = montar(pedido());
    fireEvent.click(screen.getByRole("button", { name: "Rechazar pedido" }));
    expect(await violacionesGraves(baseElement as HTMLElement)).toEqual([]);
  });
});
