import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { POST } from "@/app/api/password/forgot/route";

function pedido(cuerpo: unknown): Request {
  return new Request("http://panel.test/api/password/forgot", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-forwarded-for": "203.0.113.9" },
    body: JSON.stringify(cuerpo),
  });
}

describe("POST /api/password/forgot", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("sin correo responde 400 y no llama a la API", async () => {
    const res = await POST(pedido({ identifier: "  " }));
    expect(res.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("con 202 de la API responde ok, exista o no la cuenta", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 202 }));
    const res = await POST(pedido({ identifier: "a@b.co" }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(fetchMock.mock.calls[0][1].headers["X-Forwarded-For"]).toBe("203.0.113.9");
  });

  it("con 500 de la API ya no responde ok: avisa que no se pudo enviar", async () => {
    fetchMock.mockResolvedValue(new Response("boom", { status: 500 }));
    const res = await POST(pedido({ identifier: "a@b.co" }));
    expect(res.status).toBe(502);
    expect((await res.json()).error).toContain("No pudimos enviar el código");
  });

  it("con 429 propaga el bloqueo", async () => {
    fetchMock.mockResolvedValue(new Response("{}", { status: 429 }));
    const res = await POST(pedido({ identifier: "a@b.co" }));
    expect(res.status).toBe(429);
    expect((await res.json()).error).toContain("Demasiados intentos");
  });

  it("si la API no responde, 502", async () => {
    fetchMock.mockRejectedValue(new Error("red"));
    const res = await POST(pedido({ identifier: "a@b.co" }));
    expect(res.status).toBe(502);
  });
});
