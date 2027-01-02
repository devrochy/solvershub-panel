// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

import { PedidoAbierto } from "@/app/(app)/commerce/orders/_components/pedido-abierto";
import { FeedbackProviders } from "@/components/ui/providers";
import type { Order, OrderDetail } from "@/lib/api/types";
import { avisoDeInventario, motivoDelCierre, sePuedeCobrar, sePuedeDevolver, type Devolucion } from "@/lib/cobro-y-devolucion";
import { violacionesGraves } from "@/lib/testing/axe";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh, replace: vi.fn(), push: vi.fn() }) }));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  refresh.mockClear();
});

const pedido = (campos: Partial<OrderDetail> = {}): OrderDetail => ({
  id: "o-1",
  public_order_number: "OC-7",
  customer_id: "c-1",
  customer_name: "Ana Pérez",
  total: 38_000,
  status: "abierto",
  payment_status: "pendiente",
  payment_method: "efectivo",
  delivery_method: "recoger_en_tienda",
  delivery_full_name: null,
  delivery_address: null,
  created_at: "2026-12-27T15:00:00Z",
  line_items: [
    { id: "r-1", name: "Café", quantity: 3, unit_price: 10_000, returned_quantity: 1 },
    { id: "r-2", name: "Té", quantity: 1, unit_price: 8_000, returned_quantity: 0 },
  ],
  origin: "mostrador",
  awaiting_confirmation: false,
  can_reopen_and_confirm: false,
  buyer_phone: null,
  buyer_email: null,
  delivery_city: null,
  customer_visible: true,
  returns: [],
  has_invoice: false,
  ...campos,
});
const pagado = { payment_status: "pagado", status: "entregado" } as const;

function montar(p: OrderDetail, { puede = true, detalle = p as OrderDetail | "sin-cargar" } = {}) {
  return render(
    <FeedbackProviders>
      <PedidoAbierto pedido={p} detalle={detalle} moneda="COP" hrefFicha={null} alCerrar="/commerce/orders" puedeRevisarPagos={puede} />
    </FeedbackProviders>,
  );
}

function servidor(...respuestas: (readonly [number, unknown?] | "sin red")[]) {
  let i = 0;
  const fetch = vi.fn<typeof globalThis.fetch>(async () => {
    const r = respuestas[Math.min(i++, respuestas.length - 1)];
    if (r === "sin red") throw new TypeError("Failed to fetch");
    return new Response(JSON.stringify(r[1] ?? {}), { status: r[0] });
  });
  vi.stubGlobal("fetch", fetch);
  return fetch;
}
type Fetch = ReturnType<typeof servidor>;
const cuerpo = (f: Fetch, n = 0) => JSON.parse(String(f.mock.calls[n][1]?.body));
const clave = (f: Fetch, n = 0) => new Headers(f.mock.calls[n][1]?.headers).get("Idempotency-Key");
const boton = (name: string) => screen.getByRole("button", { name }) as HTMLButtonElement;
const escribir = (etiqueta: string | RegExp, value: string) => fireEvent.change(screen.getByLabelText(etiqueta), { target: { value } });

describe("qué se ofrece", () => {
  it("cobra solo uno abierto sin pagar ni en revisión", () => {
    const puede = (c: Partial<Order>) => sePuedeCobrar(pedido(c as Partial<OrderDetail>));
    expect(puede({})).toBe(true);
    expect(puede({ status: "entregado", payment_status: "rechazado" })).toBe(true);
    for (const c of [{ payment_status: "pagado" }, { payment_status: "en_revision" }, { payment_status: "devuelto" }, { status: "cancelado" }, { awaiting_confirmation: true }]) {
      expect(puede(c)).toBe(false);
    }
  });

  it("devuelve lo ya cobrado; la contraentrega, solo entregada", () => {
    expect(sePuedeDevolver(pedido())).toBe(false);
    expect(sePuedeDevolver(pedido({ status: "entregado" }))).toBe(false);
    expect(sePuedeDevolver(pedido({ payment_status: "pagado" }))).toBe(true);
    expect(sePuedeDevolver(pedido({ payment_status: "pagado", status: "cancelado" }))).toBe(false);
    const contraentrega = { payment_method: "efectivo_contraentrega", payment_status: "pagado" };
    expect(sePuedeDevolver(pedido(contraentrega))).toBe(false);
    expect(sePuedeDevolver(pedido({ ...contraentrega, status: "entregado" }))).toBe(true);
    const todo = [{ id: "r-1", name: "Café", quantity: 3, unit_price: 10_000, returned_quantity: 3 }];
    expect(sePuedeDevolver(pedido({ ...pagado, line_items: todo }))).toBe(false);
  });

  it("dice por qué se cerró, también si la nota se borró", () => {
    expect(motivoDelCierre({ cancel_reason: "sin_stock", status_reason: "Sin stock: llega el lunes" })).toBe("Sin stock: llega el lunes");
    expect(motivoDelCierre({ cancel_reason: "sin_stock", status_reason: null })).toBe("Sin stock");
    expect(motivoDelCierre({ cancel_reason: "otro", status_reason: "Se dañó: la nevera" })).toBe("Se dañó: la nevera");
    expect(motivoDelCierre({ cancel_reason: null, status_reason: "Venció sin pago" })).toBe("Venció sin pago");
  });

  it("avisa si al inventario no volvió todo", () => {
    const d = (restocked: number | null) => ({ items: [{ order_item_id: "r-1", quantity: 2, restocked }] }) as Devolucion;
    expect(avisoDeInventario(d(2))).toBeNull();
    expect(avisoDeInventario(d(1))).toContain("1 de 2");
    expect(avisoDeInventario(d(null))).toContain("a mano");
  });

  it("quien solo mira no ve cobrar ni devolver", () => {
    montar(pedido(), { puede: false });
    expect(screen.queryByRole("button", { name: "Registrar pago" })).toBeNull();
    cleanup();
    montar(pedido(pagado), { puede: false });
    expect(screen.queryByRole("button", { name: "Devolver productos" })).toBeNull();
  });
});

describe("registrar el pago", () => {
  it("en efectivo calcula el cambio y no deja cobrar de menos", async () => {
    const fetch = servidor([200]);
    montar(pedido());
    fireEvent.click(boton("Registrar pago"));
    escribir(/Valor recibido/, "30000");
    expect(boton("Registrar pago").disabled).toBe(true);
    expect(screen.getByRole("alert").textContent).toContain("menor que el total");
    escribir(/Valor recibido/, "50000");
    expect(screen.getByText("Cambio").parentElement?.textContent).toMatch(/12[.,]000/);
    fireEvent.click(boton("Registrar pago"));
    await waitFor(() => expect(refresh).toHaveBeenCalled());
    expect(fetch.mock.calls[0][0]).toBe("/api/pack/commerce/orders/o-1/payment-status");
    expect(cuerpo(fetch)).toEqual({ accion: "marcar_pagado", metodo: "efectivo", recibido: "50000" });
    expect(clave(fetch)).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("con datáfono exige la referencia y no manda valor recibido", async () => {
    const fetch = servidor([200]);
    montar(pedido());
    fireEvent.click(boton("Registrar pago"));
    escribir("Cómo pagó", "datafono");
    expect(boton("Registrar pago").disabled).toBe(true);
    escribir(/Referencia del pago/, " 0042 ");
    fireEvent.click(boton("Registrar pago"));
    await waitFor(() => expect(refresh).toHaveBeenCalled());
    expect(cuerpo(fetch)).toEqual({ accion: "marcar_pagado", metodo: "datafono", referencia: "0042" });
  });

  it("repite la clave al reintentar y la cambia si cambia el cobro", async () => {
    const fetch = servidor("sin red", [500, {}], [200]);
    montar(pedido());
    fireEvent.click(boton("Registrar pago"));
    fireEvent.click(boton("Registrar pago"));
    await screen.findByText(/No hay conexión con el servidor/);
    fireEvent.click(boton("Registrar pago"));
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(boton("Registrar pago").disabled).toBe(false));
    expect(clave(fetch, 1)).toBe(clave(fetch, 0));
    escribir(/Valor recibido/, "40000");
    fireEvent.click(boton("Registrar pago"));
    await waitFor(() => expect(refresh).toHaveBeenCalled());
    expect(clave(fetch, 2)).not.toBe(clave(fetch, 0));
  });

  it("si otro ya lo cobró, lo dice, cierra y se pone al día", async () => {
    servidor([409, { error: "El pedido ya está pagado.", code: "already_paid" }]);
    montar(pedido());
    fireEvent.click(boton("Registrar pago"));
    fireEvent.click(boton("Registrar pago"));
    expect(await screen.findByText("El pedido ya está pagado.")).toBeTruthy();
    expect(refresh).toHaveBeenCalled();
    expect(screen.queryByLabelText(/Valor recibido/)).toBeNull();
  });

  it("una transferencia pendiente se cobra en un solo sitio", async () => {
    servidor([200, { order_id: "o-1", payment_status: "pendiente", payment_method: "transferencia", payment_status_changed_at: null, payment_status_reason: null, items: [] }]);
    montar(pedido({ payment_method: "transferencia" }));
    await screen.findByText(/Aún no llega un comprobante/);
    expect(screen.queryByRole("button", { name: "Marcar pagado" })).toBeNull();
    fireEvent.click(boton("Registrar pago"));
    expect((screen.getByLabelText("Cómo pagó") as HTMLSelectElement).value).toBe("transferencia");
  });

  it("muestra cómo se pagó", () => {
    montar(pedido({ ...pagado, payment_method: "transferencia", paid_method: "efectivo", cash_received: 50_000, cash_change: 12_000, paid_at: "2026-12-27T16:00:00Z" }));
    expect(screen.getByText(/Efectivo · pagado/)).toBeTruthy();
    expect(screen.getByText(/Recibido .*50[.,]000 · Cambio .*12[.,]000/)).toBeTruthy();
  });
});

describe("cancelar", () => {
  async function abrir() {
    fireEvent.keyDown(screen.getByRole("button", { name: /Más acciones/ }), { key: "Enter" });
    fireEvent.click(await screen.findByRole("menuitem", { name: "Cancelar el pedido" }));
    await screen.findByLabelText(/Motivo/);
  }

  it("exige el motivo, y la nota solo con «Otro»", async () => {
    const fetch = servidor([200]);
    montar(pedido());
    await abrir();
    expect(boton("Cancelar el pedido").disabled).toBe(true);
    escribir(/Motivo/, "otro");
    expect(boton("Cancelar el pedido").disabled).toBe(true);
    escribir(/¿Qué pasó\?/, " Se dañó la nevera ");
    fireEvent.click(boton("Cancelar el pedido"));
    await waitFor(() => expect(refresh).toHaveBeenCalled());
    expect(fetch.mock.calls[0][0]).toBe("/api/pack/commerce/orders/o-1/cancel");
    expect(cuerpo(fetch)).toEqual({ motivo: "otro", nota: "Se dañó la nevera" });
    expect(clave(fetch)).toBeTruthy();
  });

  it("avisa de la factura y del dinero por devolver", async () => {
    montar(pedido({ payment_status: "pagado", has_invoice: true }));
    await abrir();
    expect(screen.getByText(/nota crédito/)).toBeTruthy();
    expect(screen.getByText(/devuélvele el dinero/)).toBeTruthy();
  });
});

describe("devolver", () => {
  it("no pasa de lo que queda y manda solo lo devuelto", async () => {
    const fetch = servidor([200]);
    montar(pedido(pagado));
    expect(screen.getByText(/Devueltas: 1/)).toBeTruthy();
    fireEvent.click(boton("Devolver productos"));
    escribir(/Motivo/, "producto_danado");
    expect(boton("Registrar devolución").disabled).toBe(true);
    escribir("Unidades devueltas de Café", "9");
    fireEvent.click(boton("Registrar devolución"));
    await waitFor(() => expect(refresh).toHaveBeenCalled());
    expect(fetch.mock.calls[0][0]).toBe("/api/pack/commerce/orders/o-1/returns");
    expect(cuerpo(fetch)).toEqual({ motivo: "producto_danado", items: [{ order_item_id: "r-1", quantity: 2 }] });
  });

  it("si otra persona devolvió antes, lo dice sin cerrar y se pone al día", async () => {
    servidor([400, { error: "No se puede devolver más de lo que se vendió.", code: "return_exceeds_quantity" }]);
    montar(pedido(pagado));
    fireEvent.click(boton("Devolver productos"));
    escribir(/Motivo/, "producto_danado");
    escribir("Unidades devueltas de Té", "1");
    fireEvent.click(boton("Registrar devolución"));
    expect(await screen.findByText(/más de lo que se vendió/)).toBeTruthy();
    expect(refresh).toHaveBeenCalled();
    expect(screen.getByLabelText(/Motivo/)).toBeTruthy();
  });

  it("cerrar y reabrir tras un corte repite la clave; después de guardar, la misma devolución es otra", async () => {
    const fetch = servidor("sin red", [200]);
    montar(pedido(pagado));
    const devolver = async (n: number) => {
      fireEvent.click(boton("Devolver productos"));
      escribir(/Motivo/, "producto_danado");
      escribir("Unidades devueltas de Café", "1");
      fireEvent.click(boton("Registrar devolución"));
      await waitFor(() => expect(fetch).toHaveBeenCalledTimes(n));
    };
    await devolver(1);
    await screen.findByText(/No hay conexión con el servidor/);
    fireEvent.click(boton("Volver"));
    await devolver(2);
    await waitFor(() => expect(screen.queryByLabelText(/Motivo/)).toBeNull());
    await devolver(3);
    expect(clave(fetch, 1)).toBe(clave(fetch, 0));
    expect(clave(fetch, 2)).not.toBe(clave(fetch, 1));
  });

  it("no manda un producto que otra persona terminó de devolver", async () => {
    const fetch = servidor([400, { error: "No se puede devolver más de lo que se vendió." }], [200]);
    const ver = (p: OrderDetail) => (
      <FeedbackProviders>
        <PedidoAbierto pedido={p} detalle={p} moneda="COP" hrefFicha={null} alCerrar="/commerce/orders" puedeRevisarPagos />
      </FeedbackProviders>
    );
    const p = pedido(pagado);
    const { rerender } = render(ver(p));
    fireEvent.click(boton("Devolver productos"));
    escribir(/Motivo/, "producto_danado");
    escribir("Unidades devueltas de Café", "2");
    escribir("Unidades devueltas de Té", "1");
    fireEvent.click(boton("Registrar devolución"));
    await screen.findByText(/más de lo que se vendió/);
    rerender(ver({ ...p, line_items: [{ ...p.line_items[0], returned_quantity: 3 }, p.line_items[1]] }));
    expect(screen.queryByLabelText("Unidades devueltas de Café")).toBeNull();
    fireEvent.click(boton("Registrar devolución"));
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
    expect(cuerpo(fetch, 1).items).toEqual([{ order_item_id: "r-2", quantity: 1 }]);
  });

  it("cuenta las devoluciones hechas", () => {
    const d = { id: "d-1", reason: "producto_danado", note: "Bolsa rota", amount: 9_500, created_by: null, created_at: "2026-12-28T15:00:00Z", items: [{ order_item_id: "r-1", quantity: 1, restocked: 1 }] };
    montar(pedido({ ...pagado, returns: [d] }));
    expect(screen.getByText("1 × Café")).toBeTruthy();
    expect(screen.getByText(/Producto dañado · Bolsa rota/)).toBeTruthy();
  });

  it("si el detalle no cargó, lo dice y no ofrece devolver", () => {
    montar(pedido(pagado), { detalle: "sin-cargar" });
    expect(screen.queryByRole("button", { name: "Devolver productos" })).toBeNull();
    expect(screen.getByText(/No pudimos cargar las devoluciones/)).toBeTruthy();
  });

  it("no tiene fallas graves de accesibilidad", async () => {
    const { baseElement } = montar(pedido({ ...pagado, has_invoice: true }));
    fireEvent.click(boton("Devolver productos"));
    expect(await violacionesGraves(baseElement as HTMLElement)).toEqual([]);
  });
});
