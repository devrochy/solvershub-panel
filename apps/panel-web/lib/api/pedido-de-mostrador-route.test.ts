import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// BFF de «Nuevo pedido» de mostrador (HU-MOS-01): exige Idempotency-Key, la reenvía y deja pasar los errores con su código.

vi.mock("next/headers", () => ({
  cookies: async () => ({ get: (n: string) => (n === "panel_session" ? { value: "token-de-prueba" } : undefined) }),
}));

import { POST } from "@/app/api/pack/commerce/orders/route";

const CLAVE = "3f1c2b6e-8a4d-4c1e-9b7a-2d5e6f708192";
const pedir = (clave?: string, body: unknown = { items: [{ variant_id: "v", quantity: 1 }] }) =>
  new Request("http://panel.test/api/pack/commerce/orders", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(clave ? { "Idempotency-Key": clave } : {}) },
    body: JSON.stringify(body),
  });

describe("BFF de pedido de mostrador", () => {
  const fetchMock = vi.fn();
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it("sin clave válida no llega a la API", async () => {
    expect((await POST(pedir())).status).toBe(400);
    expect((await POST(pedir("corta"))).status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("reenvía la clave y propaga el 201", async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ id: "p1", public_order_number: "OC-0001" }), { status: 201 }));
    const res = await POST(pedir(CLAVE));
    expect(res.status).toBe(201);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toMatch(/\/api\/v1\/pack\/commerce\/orders$/);
    expect((init.headers as Record<string, string>)["Idempotency-Key"]).toBe(CLAVE);
  });

  it("un 409 sin_stock pasa con su código", async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ error: { code: "sin_stock", message: "No hay stock suficiente." } }), { status: 409 }));
    const res = await POST(pedir(CLAVE));
    expect(res.status).toBe(409);
    expect((await res.json()).code).toBe("sin_stock");
  });
});
