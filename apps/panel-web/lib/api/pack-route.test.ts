import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// BFF genérico de los packs: `Idempotency-Key` llega a la API (HU-MOS-02 y 03) y una mal formada no.

vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => ({ value: "x" }) }) }));

import { POST } from "@/app/api/pack/[...path]/route";

const enviar = (headers: Record<string, string>) =>
  POST(new Request("http://panel.test/x", { method: "POST", body: "{}", headers }), {
    params: Promise.resolve({ path: ["commerce", "orders", "o-1", "cancel"] }),
  });

describe("BFF de los packs", () => {
  const fetchMock = vi.fn(async () => new Response("{}", { status: 200 }));
  const recibida = () => new Headers((fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].headers).get("Idempotency-Key");

  beforeEach(() => {
    fetchMock.mockClear();
    vi.stubGlobal("fetch", fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it("reenvía la clave del intento", async () => {
    expect((await enviar({ "Idempotency-Key": "clave-de-prueba-1" })).status).toBe(200);
    expect(recibida()).toBe("clave-de-prueba-1");
  });

  it("sin clave, o con una mal formada, no manda la cabecera", async () => {
    await enviar({});
    expect(recibida()).toBeNull();
    fetchMock.mockClear();
    await enviar({ "Idempotency-Key": "corta" });
    expect(recibida()).toBeNull();
  });
});
