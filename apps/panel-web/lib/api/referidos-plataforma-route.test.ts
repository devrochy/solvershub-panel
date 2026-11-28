import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// BFF de Plataforma → Referidos (SPEC-55, HU-REF-12): parche acotado, interruptor con motivo y anular con
// motivo; el 409 `ya_otorgado` pasa con su `code`.

vi.mock("next/headers", () => ({
  cookies: async () => ({ get: (n: string) => (n === "panel_session" ? { value: "token-de-prueba" } : undefined) }),
}));

import { POST as anular } from "@/app/api/platform/referidos/[id]/anular/route";
import { PUT as programa } from "@/app/api/platform/referidos/programa/route";
import { POST as interruptor } from "@/app/api/platform/referidos/programa/[accion]/route";

const ID = "3f1c2b6e-8a4d-4c1e-9b7a-2d5e6f708192";
const req = (json?: unknown, method = "POST") =>
  new Request("http://panel.test/x", { method, body: json === undefined ? undefined : JSON.stringify(json), headers: { "Content-Type": "application/json" } });

describe("BFF de referidos de la plataforma", () => {
  const fetchMock = vi.fn();
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it("el parche descarta lo que no es del contrato (incluido `activo`)", async () => {
    fetchMock.mockResolvedValue(new Response("{}", { status: 200 }));
    await programa(req({ espera_dias: 20, activo: true, version: 9, motivo: "ajuste" }, "PUT"));
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toMatch(/\/api\/v1\/admin\/platform\/referidos\/programa$/);
    expect(init.method).toBe("PUT");
    expect(JSON.parse(String(init.body))).toEqual({ espera_dias: 20, motivo: "ajuste" });
  });

  it("un parche vacío no llega a la API", async () => {
    expect((await programa(req({ activo: true }, "PUT"))).status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("el techo duro (400 con code) pasa con sus campos", async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ error: { code: "recompensa_sobre_techo", message: "Sobre el techo.", fields: { "recompensas.basic.referidor": "Máx 50000" } } }), { status: 400 }),
    );
    const res = await programa(req({ recompensas: { basic: { referidor: 99999 } } }, "PUT"));
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ code: "recompensa_sobre_techo", fields: { "recompensas.basic.referidor": "Máx 50000" } });
  });

  it("encender y apagar exigen motivo y van en lista blanca", async () => {
    fetchMock.mockResolvedValue(new Response("{}", { status: 200 }));
    expect((await interruptor(req({ motivo: "  " }), { params: Promise.resolve({ accion: "encender" }) })).status).toBe(400);
    expect((await interruptor(req({ motivo: "x" }), { params: Promise.resolve({ accion: "borrar" }) })).status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
    await interruptor(req({ motivo: " Lanzamiento ", otro: 1 }), { params: Promise.resolve({ accion: "encender" }) });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toMatch(/\/programa\/encender$/);
    expect(JSON.parse(String(init.body))).toEqual({ motivo: "Lanzamiento" });
  });

  it("encender puede dar 409 y el mensaje llega", async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ error: { code: "no_se_puede_encender", message: "Aplica la migración 0161." } }), { status: 409 }));
    const res = await interruptor(req({ motivo: "x" }), { params: Promise.resolve({ accion: "encender" }) });
    expect(res.status).toBe(409);
    expect((await res.json()).error).toMatch(/0161/);
  });

  it("anular exige un UUID y un motivo de 3 o más caracteres", async () => {
    expect((await anular(req({ motivo: "abuso" }), { params: Promise.resolve({ id: "../admin" }) })).status).toBe(400);
    expect((await anular(req({ motivo: "ab" }), { params: Promise.resolve({ id: ID }) })).status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("anular reenvía solo el motivo y deja pasar el 409 `ya_otorgado`", async () => {
    fetchMock.mockResolvedValueOnce(new Response("{}", { status: 200 }));
    await anular(req({ motivo: " Cuenta duplicada ", estado: "otorgado" }), { params: Promise.resolve({ id: ID }) });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toMatch(new RegExp(`/admin/platform/referidos/${ID}/anular$`));
    expect(JSON.parse(String(init.body))).toEqual({ motivo: "Cuenta duplicada" });
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ error: { code: "ya_otorgado", message: "Ya se otorgó." } }), { status: 409 }));
    const res = await anular(req({ motivo: "otra vez" }), { params: Promise.resolve({ id: ID }) });
    expect(res.status).toBe(409);
    expect((await res.json()).code).toBe("ya_otorgado");
  });
});
