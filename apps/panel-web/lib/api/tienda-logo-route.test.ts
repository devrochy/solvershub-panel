import { afterEach, describe, expect, it, vi } from "vitest";

const apiFetch = vi.fn();
vi.mock("@/lib/api/server", () => ({ API_BASE: "http://api.interna", SESSION_COOKIE: "s", TENANT_COOKIE: "t", apiFetch: (...a: unknown[]) => apiFetch(...a) }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));

import { GET, POST } from "@/app/api/pack/commerce/tienda/logo/route";

const ID = "11111111-1111-4111-8111-111111111111";
const pedir = (version: string) => GET(new Request(`http://panel/api/pack/commerce/tienda/logo?version=${version}`));
const conLogo = (logo_url: string | null) => apiFetch.mockResolvedValue({ ok: true, status: 200, data: { logo_url } });
const fetchMock = vi.fn();
vi.stubGlobal("fetch", fetchMock);
afterEach(() => vi.clearAllMocks());

describe("BFF del logo de la tienda (HU-TDA-11)", () => {
  it("lo descarga del backend interno, nunca del host que traiga el enlace", async () => {
    conLogo("https://otro.sitio/api/v1/files/abc.DEF-1");
    fetchMock.mockResolvedValue(new Response("x", { headers: { "content-type": "image/png" } }));
    const res = await pedir(ID);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("image/png");
    expect(fetchMock.mock.calls[0][0]).toBe("http://api.interna/api/v1/files/abc.DEF-1");
  });

  it("rechaza otra ruta, otro tipo de archivo y una versión mal escrita", async () => {
    conLogo("https://api/api/v1/admin/me");
    expect((await pedir(ID)).status).toBe(404);
    conLogo(null);
    expect((await pedir(ID)).status).toBe(404);
    expect(fetchMock).not.toHaveBeenCalled();
    conLogo("https://api/api/v1/files/abc");
    fetchMock.mockResolvedValue(new Response("<svg/>", { headers: { "content-type": "image/svg+xml" } }));
    expect((await pedir(ID)).status).toBe(404);
    apiFetch.mockClear();
    expect((await pedir("../otra")).status).toBe(400);
    expect(apiFetch).not.toHaveBeenCalled();
  });

  it("subir exige sesión", async () => {
    expect((await POST(new Request("http://panel/x", { method: "POST", body: new FormData() }))).status).toBe(401);
  });
});
