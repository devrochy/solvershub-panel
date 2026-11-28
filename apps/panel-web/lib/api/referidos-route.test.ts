import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// BFF de «regenerar mi código» (SPEC-55, HU-REF-11): exige una Idempotency-Key válida y la reenvía.

vi.mock("next/headers", () => ({
  cookies: async () => ({ get: (n: string) => (n === "panel_session" ? { value: "token-de-prueba" } : undefined) }),
}));

import { POST } from "@/app/api/referidos/mi-codigo/regenerar/route";

const pedir = (clave?: string) =>
  new Request("http://panel.test/api/referidos/mi-codigo/regenerar", { method: "POST", headers: clave ? { "Idempotency-Key": clave } : {} });

describe("BFF de regenerar el código de referido", () => {
  const fetchMock = vi.fn();
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it("sin clave de idempotencia no llega a la API", async () => {
    expect((await POST(pedir())).status).toBe(400);
    expect((await POST(pedir("corta"))).status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("reenvía la clave y devuelve el código nuevo", async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ codigo: "K7M2P9QX" }), { status: 200 }));
    const res = await POST(pedir("3f1c2b6e-8a4d-4c1e-9b7a-2d5e6f708192"));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ codigo: "K7M2P9QX" });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toMatch(/\/api\/v1\/referidos\/mi-codigo\/regenerar$/);
    expect(init.method).toBe("POST");
    expect((init.headers as Record<string, string>)["Idempotency-Key"]).toBe("3f1c2b6e-8a4d-4c1e-9b7a-2d5e6f708192");
  });

  it("un 403 del servidor pasa con su mensaje", async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ error: { code: "forbidden", message: "Solo el propietario del negocio puede regenerar su código." } }), { status: 403 }),
    );
    const res = await POST(pedir("3f1c2b6e-8a4d-4c1e-9b7a-2d5e6f708192"));
    expect(res.status).toBe(403);
    expect((await res.json()).error).toMatch(/propietario/);
  });
});
