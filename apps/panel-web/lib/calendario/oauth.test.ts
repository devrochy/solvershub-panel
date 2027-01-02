import { beforeEach, describe, expect, it, vi } from "vitest";

import { GET as retorno } from "@/app/api/calendar/oauth/callback/route";
import { GET as inicio } from "@/app/api/calendar/oauth/route";
import { destinoDeCalendario } from "@/lib/calendario/oauth";

const galletas = vi.hoisted(() => new Map<string, string>());
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: (n: string) => (galletas.has(n) ? { name: n, value: galletas.get(n) } : undefined) }),
}));

const PANEL = "https://panel.test";
const GOOGLE = "https://accounts.google.com/o/oauth2/v2/auth?state=neg.abc";
const fetchMock = vi.fn();

const pedir = (ruta: string) => new Request(`http://0.0.0.0:3000${ruta}`, { headers: { host: "panel.test" } });
const iniciar = (next: string) => inicio(pedir(`/api/calendar/oauth?next=${encodeURIComponent(next)}`));
const volver = (query: string) => retorno(pedir(`/api/calendar/oauth/callback?${query}`));
const a302 = (location: string, cookie?: string) =>
  new Response(null, { status: 302, headers: { location, ...(cookie ? { "set-cookie": cookie } : {}) } });

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  galletas.clear();
  galletas.set("panel_session", "tok");
});

const AJENOS = ["//otro.test", "/\\otro.test", "/\t/otro.test", "https://otro.test", "/login", "/api/session/close", "/calendar/../api/session/close", "/calendario-falso", "/settings", ""];

describe("destinoDeCalendario", () => {
  it("deja las pantallas que conectan una cuenta", () => {
    for (const r of ["/calendar", "/calendar?ajustes=agendas", "/connections/abc/schedule"]) {
      expect(destinoDeCalendario(r)).toBe(r);
    }
  });
  it.each(AJENOS)("rechaza %j", (r) => expect(destinoDeCalendario(r)).toBeNull());
});

describe("inicio del OAuth de Google", () => {
  it("lleva a Google y reenvía la cookie de la API", async () => {
    fetchMock.mockResolvedValue(a302(GOOGLE, "oauth_state=neg.abc; Path=/; HttpOnly"));
    const res = await iniciar("/calendar?ajustes=agendas");
    expect(res.headers.get("location")).toBe(GOOGLE);
    expect(res.headers.get("set-cookie")).toContain("oauth_state=neg.abc");
    expect(String(fetchMock.mock.calls[0][0])).toContain("next=%2Fcalendar%3Fajustes%3Dagendas");
  });

  it.each(AJENOS)("con el destino %j vuelve a Agenda, también si la API falla", async (next) => {
    fetchMock.mockRejectedValue(new Error("red"));
    const res = await iniciar(next);
    expect(String(fetchMock.mock.calls[0][0])).toMatch(/next=%2Fcalendar$/);
    expect(res.headers.get("location")).toBe(`${PANEL}/calendar?google=error`);
  });

  it("solo sale del panel hacia Google", async () => {
    fetchMock.mockResolvedValue(a302("https://otro.test/o/oauth2"));
    expect((await iniciar("/calendar?ajustes=agendas")).headers.get("location")).toBe(
      `${PANEL}/calendar?ajustes=agendas&google=error`,
    );
  });
});

describe("retorno del OAuth de Google", () => {
  it("con el state de este navegador, termina en la pantalla que indicó la API", async () => {
    galletas.set("oauth_state", "neg.abc");
    fetchMock.mockResolvedValue(a302(`${PANEL}/connections/c1/schedule?google=ok`, "oauth_state=; Max-Age=0"));
    const res = await volver("state=neg.abc&code=c");
    expect(res.headers.get("location")).toBe(`${PANEL}/connections/c1/schedule?google=ok`);
    expect(res.headers.get("set-cookie")).toContain("oauth_state=");
    expect(fetchMock.mock.calls[0][1].headers.Cookie).toBe("oauth_state=neg.abc");
  });

  it.each([
    ["sin cookie", undefined, "state=neg.abc&code=c"],
    ["sin state", "neg.abc", "code=c"],
    ["distinto", "neg.abc", "state=neg.xyz&code=c"],
    ["de otro largo", "neg.abc", "state=neg.abcd&code=c"],
  ])("state %s: no llama a la API y limpia las cookies", async (_caso, cookie, query) => {
    if (cookie) galletas.set("oauth_state", cookie);
    const res = await volver(query);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(res.headers.get("location")).toBe(`${PANEL}/calendar?google=error`);
    expect(res.headers.getSetCookie().map((c) => c.split("=")[0])).toEqual(["oauth_state", "oauth_next", "oauth_conn"]);
  });

  it.each([
    ["https://otro.test/calendar?google=ok", `${PANEL}/calendar?google=ok`],
    ["https://otro.test/otra", `${PANEL}/calendar?google=error`],
    ["//otro.test//otro.test", `${PANEL}/calendar?google=error`],
  ])("la respuesta %s se queda en el panel", async (location, esperado) => {
    galletas.set("oauth_state", "neg.abc");
    fetchMock.mockResolvedValue(a302(location));
    expect((await volver("state=neg.abc&code=c")).headers.get("location")).toBe(esperado);
  });

  it("sin sesión va al login", async () => {
    galletas.clear();
    expect((await volver("state=a&code=c")).headers.get("location")).toBe(`${PANEL}/login`);
  });
});
