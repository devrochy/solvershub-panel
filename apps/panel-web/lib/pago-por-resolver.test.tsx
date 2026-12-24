// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

import { ResolverPago } from "@/app/(app)/comercio/pedidos/_components/resolver-pago";
import { FeedbackProviders } from "@/components/ui/providers";
import { decisionesDePago, efectoDeLaDecision } from "@/lib/pago-por-resolver";
import { ESTADOS_DE_PAGO } from "@/lib/pedidos";
import { violacionesGraves } from "@/lib/testing/axe";
import { pagoDePedido } from "@/lib/ventas";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh, replace: vi.fn(), push: vi.fn() }) }));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  refresh.mockClear();
});

const pedido = (status: string, payment_status: string, payment_method = "wompi") => ({ id: "o-1", status, payment_status, payment_method });

function montar(p: ReturnType<typeof pedido>) {
  return render(
    <FeedbackProviders>
      <ResolverPago pedido={p} />
    </FeedbackProviders>,
  );
}

describe("qué se puede decidir de un pago", () => {
  it("todo pago en revisión tiene salida; una transferencia abierta sale por su comprobante", () => {
    for (const estado of ["abierto", "despachado", "entregado", "cancelado", "expirado"]) {
      expect(decisionesDePago(pedido(estado, "en_revision"))).toHaveLength(3);
    }
    expect(decisionesDePago(pedido("cancelado", "en_revision", "transferencia"))).toHaveLength(3);
    expect(decisionesDePago(pedido("abierto", "en_revision", "transferencia"))).toEqual([]);
  });

  it("un pagado solo registra devolución si el pedido se cerró; devuelto es final", () => {
    expect(decisionesDePago(pedido("cancelado", "pagado"))).toEqual(["registrar_devolucion"]);
    expect(decisionesDePago(pedido("abierto", "pagado"))).toEqual([]);
    expect(decisionesDePago(pedido("cancelado", "devuelto"))).toEqual([]);
  });

  it("avisa que devolver el dinero de un pedido abierto lo cancela", () => {
    expect(efectoDeLaDecision("registrar_devolucion", pedido("abierto", "en_revision"))).toContain("queda cancelado");
    expect(efectoDeLaDecision("registrar_devolucion", pedido("entregado", "en_revision"))).not.toContain("queda cancelado");
  });

  it("«devuelto» se lee en palabras en la lista y en el filtro", () => {
    expect(pagoDePedido("devuelto")).toEqual({ label: "Pago devuelto", tono: "neutral" });
    expect(ESTADOS_DE_PAGO.devuelto).toBe("Devuelto");
  });
});

describe("bloque para resolver el pago", () => {
  it("pide el motivo, envía la decisión y refresca", async () => {
    const fetch = vi.fn<typeof globalThis.fetch>(async () => new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetch);
    const { container } = montar(pedido("cancelado", "en_revision"));
    expect(await violacionesGraves(container)).toEqual([]);
    fireEvent.click(screen.getByRole("button", { name: "Registrar la devolución" }));
    const enviar = screen.getByRole("button", { name: "Registrar la devolución" });
    expect(enviar.hasAttribute("disabled")).toBe(true);
    fireEvent.change(screen.getByLabelText("Motivo"), { target: { value: " Sin unidades " } });
    fireEvent.click(enviar);
    await waitFor(() => expect(refresh).toHaveBeenCalled());
    expect(JSON.parse(String(fetch.mock.calls[0][1]?.body))).toEqual({ accion: "registrar_devolucion", nota: "Sin unidades" });
  });

  it("si el servidor lo rechaza, dice por qué y conserva el motivo", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ error: "Ya no está en revisión.", code: "conflict", details: null }), { status: 409 })));
    montar(pedido("abierto", "en_revision"));
    fireEvent.click(screen.getByRole("button", { name: "Aceptar el pago" }));
    fireEvent.change(screen.getByLabelText("Motivo"), { target: { value: "Coincide" } });
    fireEvent.click(screen.getByRole("button", { name: "Aceptar el pago" }));
    expect(await screen.findByText("Ya no está en revisión.")).toBeTruthy();
    expect((screen.getByLabelText("Motivo") as HTMLTextAreaElement).value).toBe("Coincide");
  });
});
