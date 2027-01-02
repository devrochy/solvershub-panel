import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// BFF del chat de ayuda (HU-AYU-05): solo pasan los campos conocidos, y 429/204 llegan enteros al navegador.

const cookies = new Map<string, string>([["panel_session", "token-de-prueba"], ["panel_tenant", "t-1"]]);

vi.mock("next/headers", () => ({
  cookies: async () => ({ get: (nombre: string) => (cookies.has(nombre) ? { value: cookies.get(nombre) } : undefined) }),
}));

import { GET as conversacion } from "@/app/api/help/conversations/[id]/route";
import { POST as preguntar } from "@/app/api/help/questions/route";
import { POST as calificar } from "@/app/api/help/questions/[id]/rating/route";
import { GET as inicio } from "@/app/api/help/route";

const ID = "00000000-0000-4000-8000-00000000000a";
const CLAVE = "clave-de-prueba-1";
const post = (json: unknown, clave?: string) =>
  new Request("http://panel.test/x", { method: "POST", body: JSON.stringify(json), headers: clave ? { "Idempotency-Key": clave } : {} });
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });

describe("BFF del chat de ayuda", () => {
  const fetchMock = vi.fn();
  const llamada = () => fetchMock.mock.calls[0] as [string, RequestInit];

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it("pregunta con la clave, el negocio y solo los campos conocidos", async () => {
    fetchMock.mockResolvedValue(Response.json({ id: ID }, { status: 201 }));
    const res = await preguntar(post({ pregunta: "¿Cómo?", conversacion_id: ID, ruta: "/connections", superficie: "apk", nivel: "tecnico" }, CLAVE));
    expect(res.ok).toBe(true);
    const [url, init] = llamada();
    expect(url).toMatch(/\/api\/v1\/ayuda\/preguntas$/);
    const cabeceras = new Headers(init.headers);
    expect(cabeceras.get("Idempotency-Key")).toBe(CLAVE);
    expect(cabeceras.get("X-Tenant-Id")).toBe("t-1");
    expect(cabeceras.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(init.body))).toEqual({ pregunta: "¿Cómo?", superficie: "panel", conversacion_id: ID, ruta: "/connections" });
  });

  it("sin clave, sin pregunta o con un id que no es uuid no llama a la API", async () => {
    expect((await preguntar(post({ pregunta: "hola" }))).status).toBe(400);
    expect((await preguntar(post({}, CLAVE))).status).toBe(400);
    expect((await calificar(post({ util: true }), ctx("../me"))).status).toBe(400);
    expect((await calificar(post({ util: "sí" }), ctx(ID))).status).toBe(400);
    expect((await conversacion(new Request("http://panel.test/x"), ctx("x"))).status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("el límite conserva el código, el mensaje y Retry-After", async () => {
    fetchMock.mockResolvedValue(
      Response.json({ error: { code: "demasiadas_preguntas", message: "Espera." } }, { status: 429, headers: { "Retry-After": "720" } }),
    );
    const res = await preguntar(post({ pregunta: "¿Cómo?" }, CLAVE));
    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).toBe("720");
    expect(await res.json()).toMatchObject({ error: "Espera.", code: "demasiadas_preguntas" });
  });

  it("califica: el motivo solo acompaña a un «no»", async () => {
    fetchMock.mockImplementation(async () => new Response(null, { status: 204 }));
    expect((await calificar(post({ util: false, motivo_no_util: "incompleta" }), ctx(ID))).status).toBe(204);
    await calificar(post({ util: true, motivo_no_util: "incompleta" }), ctx(ID));
    await calificar(post({ util: false, motivo_no_util: "otro" }), ctx(ID));
    expect(fetchMock.mock.calls.map(([, init]) => JSON.parse(String((init as RequestInit).body)))).toEqual([
      { util: false, motivo_no_util: "incompleta" },
      { util: true, motivo_no_util: null },
      { util: false, motivo_no_util: null },
    ]);
  });

  it("pide las sugerencias de la sección sin dejar colar otros parámetros", async () => {
    fetchMock.mockResolvedValue(Response.json({ disponible: true }));
    await inicio(new Request("http://panel.test/api/help?section=a%26b%3D1"));
    expect(llamada()[0]).toMatch(/\/ayuda\?seccion=a%26b%3D1$/);
  });
});
