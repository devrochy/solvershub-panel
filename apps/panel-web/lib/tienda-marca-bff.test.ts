import { describe, expect, it, vi } from "vitest";

const apiFetch = vi.fn(async () => ({ ok: true, status: 200, data: { bien: true } }));
vi.mock("@/lib/api/server", () => ({ API_BASE: "http://api", SESSION_COOKIE: "s", TENANT_COOKIE: "t", apiFetch }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: (k: string) => ({ value: k === "s" ? "ficha" : "negocio" }) }) }));

describe("BFF del manual de marca (HU-TDA-16)", () => {
  it("consulta la misma ruta de la API, con la huella", async () => {
    const { GET } = await import("@/app/api/pack/commerce/tienda/marca/route");
    expect(await (await GET(new Request("http://panel/api/pack/commerce/tienda/marca?huella=abc"))).json()).toEqual({ bien: true });
    expect(apiFetch).toHaveBeenCalledWith("/pack/commerce/tienda/marca?huella=abc");
  });

  it("manda las páginas y devuelve el error con su código y en el idioma de la persona", async () => {
    const { POST } = await import("@/app/api/pack/commerce/tienda/marca/route");
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ error: { message: "Esa lectura no existe.", code: "estimado_cambio", details: { estimado: 3 } } }), { status: 409 }));
    vi.stubGlobal("fetch", fetchMock);
    const body = new FormData();
    body.append("datos", "{}");
    const res = await POST(new Request("http://panel/x", { method: "POST", body }));
    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ code: "estimado_cambio", details: { estimado: 3 }, error: expect.any(String) });
    expect(fetchMock).toHaveBeenCalledWith("http://api/api/v1/pack/commerce/tienda/marca", expect.objectContaining({ headers: { Authorization: "Bearer ficha", "X-Tenant-Id": "negocio" } }));
    vi.unstubAllGlobals();
  });
});
