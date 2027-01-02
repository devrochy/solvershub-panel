// @vitest-environment jsdom
import type { ReactNode } from "react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";

import { FeedbackProviders } from "@/components/ui/providers";
import { violacionesGraves } from "@/lib/testing/axe";
import { agentes, consolaConexiones, conversacionesDeAgente, me, plan, tareasVacias } from "@/lib/testing/fixtures";
import { resolverServidor } from "@/lib/testing/servidor";

// Vista de un agente (HU-AOS-47): pestañas, estado vacío que explica cómo probar y la pestaña de
// conversaciones solo para quien puede verlas (nunca un 403 por diseño).

const respuestas: Record<string, unknown> = {};
const llamadas: string[] = [];
const redirect = vi.hoisted(() => vi.fn());

vi.mock("@/lib/api/server", async (original) => ({
  ...(await original<typeof import("@/lib/api/server")>()),
  apiFetch: vi.fn(async (ruta: string) => {
    llamadas.push(ruta);
    const data = respuestas[ruta.split("?")[0]];
    return data === undefined ? { ok: false, status: 404, error: "sin fixture" } : { ok: true, status: 200, data };
  }),
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => undefined, getAll: () => [], has: () => false }),
  headers: async () => new Headers(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), prefetch: vi.fn(), back: vi.fn() }),
  usePathname: () => "/agents/00000000-0000-4000-8000-000000000001",
  useSearchParams: () => new URLSearchParams(),
  redirect,
  notFound: vi.fn(() => {
    throw new Error("NOT_FOUND");
  }),
}));

// El chat de prueba pide su historial al montar: aquí basta con saber por qué conexión se abrió.
vi.mock("@/app/(app)/assistant/_components/chat-prueba", () => ({
  ChatPrueba: ({ conexionId, agenteId }: { conexionId?: string; agenteId?: string }) => (
    <div data-testid="chat">{conexionId ?? agenteId}</div>
  ),
}));

type Pagina = (props: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string>>;
}) => Promise<ReactNode>;

beforeAll(() => {
  window.matchMedia ??= ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => undefined,
    removeListener: () => undefined,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    dispatchEvent: () => false,
  })) as typeof window.matchMedia;
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});

afterEach(() => {
  cleanup();
  llamadas.length = 0;
  for (const k of Object.keys(respuestas)) delete respuestas[k];
});

const COORDINADOR = "00000000-0000-4000-8000-0000000000cc";
describe("ficha del Coordinador", () => {
  it("lleva a sus opciones en vez de «no existe» (A-28)", async () => {
    Object.assign(respuestas, { "/admin/agents/overview": agentes, "/admin/me": me, "/admin/agents": [{ id: COORDINADOR, kind: "core", status: "published", name: "Coordinador" }] });
    await expect(abrir(COORDINADOR)).rejects.toThrow("NOT_FOUND");
    expect(redirect).toHaveBeenCalledWith(`/agents/${COORDINADOR}/customize`);
    redirect.mockClear();
    await expect(abrir("00000000-0000-4000-8000-0000000000ff")).rejects.toThrow("NOT_FOUND");
    expect(redirect).not.toHaveBeenCalled();
  });
});

async function abrir(id: string, sp: Record<string, string> = {}) {
  const Pagina = (await import("@/app/(app)/agents/[id]/page")).default as Pagina;
  const arbol = await resolverServidor(await Pagina({ params: Promise.resolve({ id }), searchParams: Promise.resolve(sp) }));
  return render(<FeedbackProviders>{arbol}</FeedbackProviders>);
}

/** La frase de la cabecera con lo que hizo esta semana (AGT-03). */
function fraseDeLaSemana(): string | undefined {
  return Array.from(document.querySelectorAll("p")).find((p) => p.textContent?.includes("esta semana"))?.textContent ?? undefined;
}

// Los tests que montan la página y corren axe usan 15 s, como lib/a11y/paginas.test.tsx: en el
// runner del CI con carga, el primer import de la página y axe pasan de los 5 s por defecto.
describe("vista de un agente", () => {
  it("muestra sus conversaciones, las cuatro pestañas y «Probar» como botón (AGT-04)", async () => {
    Object.assign(respuestas, {
      "/admin/agents/overview": agentes,
      "/admin/me": me,
      "/admin/agents/00000000-0000-4000-8000-000000000001/conversations": conversacionesDeAgente,
    });
    const { container } = await abrir("00000000-0000-4000-8000-000000000001", { dias: "7" });
    expect(screen.getByRole("heading", { level: 1, name: "Atención" })).toBeTruthy();
    expect(screen.getAllByText("test-Ana").length).toBeGreaterThan(0);
    expect(screen.queryByText("v3")).toBeNull();
    const pestanas = screen.getByRole("navigation", { name: "Pestañas de Atención" });
    expect(within(pestanas).getAllByRole("link").map((a) => a.textContent)).toEqual(["Actividad", "Lo que sabe", "Dónde atiende", "Consumo"]);
    const queVer = screen.getByRole("navigation", { name: "Qué ver" });
    expect(within(queVer).getAllByRole("link").map((a) => a.textContent)).toEqual(["Conversaciones", "Tareas", "Clientes", "Registros"]);
    expect(within(queVer).getByRole("link", { name: "Tareas" }).getAttribute("href")).toBe("/agents/00000000-0000-4000-8000-000000000001?ver=tareas&dias=7");
    expect(screen.getByRole("button", { name: "Probar" })).toBeTruthy();
    // El período se aplica al tocarlo: no hay «Filtrar».
    expect(within(screen.getByRole("navigation", { name: "Período" })).getByRole("link", { name: "7 días" }).getAttribute("aria-current")).toBe("page");
    expect(screen.queryByRole("button", { name: "Filtrar" })).toBeNull();
    expect(llamadas.some((r) => r.startsWith("/admin/agents/00000000-0000-4000-8000-000000000001/conversations?desde="))).toBe(true);
    expect(await violacionesGraves(container)).toEqual([]);
  }, 15_000);

  it("sin datos explica qué va a aparecer y cómo probarlo", async () => {
    Object.assign(respuestas, {
      "/admin/agents/overview": agentes,
      "/admin/me": me,
      [`/admin/agents/${agentes.items[1].ref}/tasks`]: tareasVacias,
    });
    await abrir(agentes.items[1].ref, { tab: "tareas" });
    expect(screen.getByText("Todavía no hay tareas de Ventas")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Abrir el chat web" }).getAttribute("href")).toBe("/settings?tab=web-chat");
  });

  it("sin permiso de conversaciones no muestra esa pestaña ni la pide", async () => {
    const permisos = Object.fromEntries(Object.entries(me.permissions ?? {}).filter(([k]) => k !== "conversations"));
    Object.assign(respuestas, {
      "/admin/agents/overview": agentes,
      "/admin/me": { ...me, role: "colaborador", permissions: permisos },
      "/admin/agents/00000000-0000-4000-8000-000000000001/tasks": tareasVacias,
    });
    await abrir("00000000-0000-4000-8000-000000000001");
    expect(screen.queryByRole("link", { name: "Conversaciones" })).toBeNull();
    expect(llamadas.some((r) => r.includes("/conversations"))).toBe(false);
  });

  it("el dueño no ve dólares ni tokens: el consumo va en respuestas y créditos", async () => {
    const fila = { turns: 2, input_tokens: 10, output_tokens: 5, cost_usd: null };
    Object.assign(respuestas, {
      "/admin/agents/overview": agentes,
      "/admin/me": me,
      "/admin/agents/00000000-0000-4000-8000-000000000001/usage": {
        periodo: { desde: "2026-09-18T00:00:00Z", hasta: "2026-10-18T00:00:00Z" },
        incluye_sin_atribuir: true,
        total: fila,
        by_connection: [{ ...fila, connection_id: null, connection_label: null }],
        by_day: [{ ...fila, day: "2026-10-18" }],
        consistency: { scope: "negocio", measurements: [] },
      },
      "/admin/agents/00000000-0000-4000-8000-000000000001/conversations": {
        ...conversacionesDeAgente,
        items: conversacionesDeAgente.items.map((c) => ({ ...c, cost_usd: 0.4 })),
      },
    });
    await abrir("00000000-0000-4000-8000-000000000001", { tab: "consumo" });
    expect(screen.getByText("Respuestas en el período")).toBeTruthy();
    expect(screen.getByText("Créditos este mes")).toBeTruthy();
    expect(screen.queryByText("Costo de proveedor")).toBeNull();
    expect(screen.queryByRole("columnheader", { name: /costo|tokens/i })).toBeNull();
    cleanup();
    await abrir("00000000-0000-4000-8000-000000000001");
    expect(screen.getAllByText("test-Ana").length).toBeGreaterThan(0);
    expect(screen.queryByRole("columnheader", { name: /costo/i })).toBeNull();
  });

  it("un ref que no es un id (tampoco `general`) es 404", async () => {
    await expect(abrir("ventas")).rejects.toThrow("NOT_FOUND");
  });
});

describe("ficha del agente (HU-UX-09)", () => {
  const VENTAS = agentes.items[1];
  const ID = VENTAS.id as string;
  const CONEXION = consolaConexiones.items[0];
  const consola = {
    ...consolaConexiones,
    items: [
      {
        ...CONEXION,
        agents: [
          {
            instance_id: "test-inst-1",
            agent_id: ID,
            key: "ventas",
            name: "Ventas",
            role: "specialist" as const,
            is_default: true,
            enabled: true,
            priority: 100,
            release_version: 3,
            latest_version: 3,
          },
        ],
      },
      consolaConexiones.items[1],
    ],
  };
  const detalle = {
    id: ID,
    key: "ventas",
    kind: "specialist",
    contract: "agentspec/3",
    name: "Ventas",
    description: "Toma pedidos y resuelve dudas de productos",
    status: "active",
    latest_version: 3,
    created_at: "2026-10-01T00:00:00Z",
    draft: {
      content: { procedures: [{ id: "pack_commerce.consultar_catalogo", version: "^1.0" }] },
      lock_version: 2,
      base_version_id: null,
      updated_at: "2026-10-01T00:00:00Z",
    },
    versions: [{ id: "v3", version: 3, label: "", contract: "", content_hash: "", notes: "", legacy: false, created_at: "2026-10-02T00:00:00Z" }],
  };
  const fiabilidad = {
    minimum_sample: { turns: 30, tasks: 5 },
    operational: {
      by_agent: [
        { instance_id: "test-inst-1", name: "Ventas", turns: 40, escalated: 4, escalation_rate: 0.1, p95_ms: null, cost_usd: null },
        { instance_id: "otra", name: "Otro", turns: 100, escalated: 100, escalation_rate: 1, p95_ms: null, cost_usd: null },
      ],
    },
  };
  const uso = {
    periodo: { desde: "2026-10-30T00:00:00Z", hasta: "2026-11-06T00:00:00Z" },
    incluye_sin_atribuir: false,
    total: { turns: 40, input_tokens: 10, output_tokens: 5, cost_usd: 1.25 },
    by_connection: [],
    by_day: [],
    consistency: { scope: "negocio", measurements: [] },
  };

  function base() {
    Object.assign(respuestas, {
      "/admin/agents/overview": agentes,
      "/admin/me": me,
      "/admin/connections/console": consola,
      [`/admin/agents/${ID}`]: detalle,
      "/admin/reliability": fiabilidad,
      [`/admin/agents/${ID}/usage`]: uso,
      [`/admin/agents/${ID}/conversations`]: { ...conversacionesDeAgente, total: 7 },
    });
  }

  it("cabecera: cambiar de agente en el título, propósito, «Publicado · vX», Personalizar y lo que hizo en una frase", async () => {
    base();
    respuestas["/admin/plan"] = { ...plan, credit: { ...plan.credit, by_agent: [{ agent_id: ID, name: "Ventas", used: 3200 }] } };
    const { container } = await abrir(ID, { tab: "conexiones" });
    expect(screen.getByRole("button", { name: "Cambiar de agente" })).toBeTruthy();
    expect(screen.queryByRole("navigation", { name: "Tus agentes" })).toBeNull();
    expect(screen.getByText("Toma pedidos y resuelve dudas de productos · Atiende en WhatsApp principal")).toBeTruthy();
    expect(screen.getByText("Publicado · v3")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Personalizar" }).getAttribute("href")).toBe(`/agents/${ID}/customize`);
    // 4 escaladas de 40 respuestas del agente: la otra instancia no cuenta. Sin dólares para el dueño.
    expect(fraseDeLaSemana()).toBe(
      "7 conversaciones esta semana · 90 % sin pasar a una persona · 3.200 créditos este mes",
    );
    expect(document.body.textContent).not.toMatch(/1,25/);
    // El costo de 7 días es de proveedor: solo se pide para el master.
    expect(llamadas.some((r) => r.startsWith(`/admin/agents/${ID}/usage`))).toBe(false);
    expect(llamadas.some((r) => r.startsWith(`/admin/agents/${ID}/conversations?desde=`) && r.includes("page_size=1"))).toBe(true);
    expect(await violacionesGraves(container)).toEqual([]);
  }, 15_000);

  it("Dónde atiende (también desde ?tab=conexiones): filas que abren la conexión y sin período", async () => {
    base();
    await abrir(ID, { tab: "conexiones" });
    const tabla = screen.getByRole("table", { name: "Conexiones donde atiende Ventas" });
    expect(within(tabla).getByRole("link", { name: "Abrir la conexión WhatsApp principal" }).getAttribute("href")).toBe("/connections/test-conn-1");
    expect(tabla.textContent).toContain("WhatsApp oficial (Meta)");
    expect(tabla.textContent).toContain("Atiende primero");
    expect(tabla.textContent).not.toContain("Google Calendar");
    expect(screen.getByRole("link", { name: "Asignar a una conexión" }).getAttribute("href")).toBe(`/agents/${ID}/customize?paso=publicar`);
    expect(screen.queryByLabelText(/Período/i)).toBeNull();
    // Una sola llamada a la consola para todo el negocio, no una por conexión.
    expect(llamadas.filter((r) => r.startsWith("/admin/connections")).length).toBe(1);
  });

  it("Lo que sabe (también desde ?tab=superpoderes): interruptores con la habilidad de origen y las habilidades", async () => {
    base();
    Object.assign(respuestas, {
      [`/pack/pack_knowledge/agents/${ID}/documents`]: [],
      [`/admin/agents/${ID}/skills`]: {
        items: [{ pack_id: "pack_knowledge", installed: false, status: null, config: {} }],
        total: 1,
        page: 1,
        has_more: false,
      },
      "/admin/agent-superpowers": {
        items: [
          { id: "pack_commerce.consultar_catalogo", version: "1.0.0", skill: "pack_commerce", title: "Tomar pedidos", description: "", phrases: ["a", "b", "c"] },
        ],
        total: 1,
        page: 1,
        page_size: 100,
        has_more: false,
      },
      "/admin/plugins": [{ id: "pack_commerce", display_name: "Comercio" }],
    });
    const { container } = await abrir(ID, { tab: "superpoderes" });
    const interruptor = screen.getByRole("switch", { name: "Tomar pedidos" });
    expect(interruptor.getAttribute("aria-checked")).toBe("true");
    // HU-AOS-80: los interruptores siguen editables y hay un enlace a Personalizar.
    expect(interruptor.hasAttribute("disabled")).toBe(false);
    expect(screen.getByRole("link", { name: "Personalizar lo que sabe" }).getAttribute("href")).toBe(
      `/agents/${ID}/customize?paso=habilidades`,
    );
    expect(screen.getByText("De la habilidad Comercio")).toBeTruthy();
    // Los documentos ya no van sueltos: viven dentro de la tarjeta de Conocimiento.
    expect(screen.getByRole("heading", { name: "Habilidades" })).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Documentos" })).toBeNull();
    expect(await violacionesGraves(container)).toEqual([]);
  }, 15_000);

  it("Lo que sabe: si el agente ofrece transferencia, la ficha no avisa que «Comprobar transferencia» está apagada (la activa el servidor al publicar)", async () => {
    base();
    const contraEntrega = { id: "ce", kind: "contra_entrega", nombre: "Contra entrega", enabled: true, is_default: false, position: 0, instructions: "", config: {}, tiene_qr: false };
    const transferencia = { id: "tr", kind: "transferencia", nombre: "Cuenta de prueba", enabled: true, is_default: false, position: 1, instructions: "", config: { entity: "Banco de prueba" }, tiene_qr: false };
    Object.assign(respuestas, {
      [`/pack/pack_knowledge/agents/${ID}/documents`]: [],
      [`/admin/agents/${ID}/skills`]: { items: [], total: 0, page: 1, has_more: false },
      "/admin/agent-superpowers": {
        items: [
          { id: "pack_commerce.comprobar_transferencia", version: "1.0.0", skill: "pack_commerce", title: "Comprobar transferencia", description: "", phrases: ["a", "b", "c"] },
        ],
        total: 1,
        page: 1,
        page_size: 100,
        has_more: false,
      },
      "/admin/plugins": [{ id: "pack_commerce", display_name: "Comercio" }],
      "/pack/payments/types": { items: [contraEntrega, transferencia], kinds: [], uso: { usados: 1, tope: 8 } },
      [`/pack/commerce/agents/${ID}/payment-types`]: { personalizada: false, items: [contraEntrega, transferencia] },
    });
    await abrir(ID, { tab: "sabe" });
    // El borrador no declara «Comprobar transferencia», pero el servidor la activará: no hay nada que «revisar».
    expect(screen.queryByText(/está apagada/)).toBeNull();
    expect(document.querySelector('[data-automatico="pack_commerce.comprobar_transferencia"]')?.textContent).toContain("Activo");
  }, 15_000);

  it("?tab=probar abre el cajón hablándole al agente; la prueba por la conexión queda como segunda opción", async () => {
    base();
    await abrir(ID, { tab: "probar" });
    expect(screen.getByRole("dialog", { name: "Probar a Ventas" })).toBeTruthy();
    expect(screen.getByTestId("chat").textContent).toBe(ID);
    fireEvent.click(screen.getByRole("button", { name: /^Como en/ }));
    expect(screen.getByTestId("chat").textContent).toBe("test-conn-1");
  });

  it("si la consola no responde, la ficha abre igual y lo explica", async () => {
    base();
    delete respuestas["/admin/connections/console"];
    await abrir(ID, { tab: "conexiones" });
    expect(screen.getByText(/No pudimos ver cómo atiende en cada conexión/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "test-Chat web" }).getAttribute("href")).toBe("/connections/00000000-0000-4000-8000-0000000000c1");
    // Sin la consola no hay porcentaje: la frase sale con lo que sí cargó.
    expect(fraseDeLaSemana()).toBe("7 conversaciones esta semana");
  });
});

describe("nivel de IA en la ficha (HU-BILL-24, HU-BILL-27)", () => {
  const ID = "00000000-0000-4000-8000-000000000001";
  const uso = {
    periodo: { desde: "2026-09-18T00:00:00Z", hasta: "2026-10-18T00:00:00Z" },
    incluye_sin_atribuir: true,
    total: { turns: 0, input_tokens: 0, output_tokens: 0, cost_usd: null },
    by_connection: [],
    by_day: [],
    consistency: { scope: "negocio", measurements: [] },
  };
  const detalle = (kind: string) => ({
    id: ID, key: "atencion", name: "Atención", kind, description: "", status: "active", nivel_ia: "estandar",
    draft: { content: {}, lock_version: 1 }, versions: [], latest_version: 1, paused: false,
  });

  it("Consumo trae el selector con créditos por conversación; en Basic, Avanzado atenuado", async () => {
    Object.assign(respuestas, {
      "/admin/agents/overview": agentes,
      "/admin/me": me,
      "/admin/plan": plan,
      [`/admin/agents/${ID}`]: detalle("specialist"),
      [`/admin/agents/${ID}/usage`]: uso,
    });
    const { container } = await abrir(ID, { tab: "consumo" });
    expect(screen.getByRole("heading", { name: "Nivel de IA" })).toBeTruthy();
    expect(screen.getByRole("radio", { name: /Estándar · ≈ 11 créditos por conversación/ }).getAttribute("aria-checked")).toBe("true");
    expect((screen.getByRole("radio", { name: /Avanzado · ≈ 45 créditos por conversación/ }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText(/Se aplica al publicar/)).toBeTruthy();
    expect(container.textContent).not.toMatch(/deepseek/i);
  });

  it("el Coordinador no tiene selector de nivel de IA", async () => {
    Object.assign(respuestas, {
      "/admin/agents/overview": { ...agentes, items: agentes.items.map((a) => (a.id === ID ? { ...a, kind: "core" } : a)) },
      "/admin/me": me,
      "/admin/plan": plan,
      [`/admin/agents/${ID}`]: detalle("core"),
      [`/admin/agents/${ID}/usage`]: uso,
    });
    await abrir(ID, { tab: "consumo" });
    expect(screen.queryByRole("heading", { name: "Nivel de IA" })).toBeNull();
    expect(screen.queryByRole("radio", { name: /Avanzado/ })).toBeNull();
  });
});

describe("pestaña Pruebas en la ficha (SPEC-53, HU-AOS-105)", () => {
  const VENTAS = agentes.items[1].ref;
  const listado = { escenarios: [], tope: 50, ultima_corrida: null };
  const nombresDePestanas = () => within(screen.getByRole("navigation", { name: /Pestañas de/ })).getAllByRole("link").map((a) => a.textContent);

  afterEach(() => vi.unstubAllEnvs());

  it("con la bandera apagada en este entorno no hay pestaña, y ?tab=pruebas abre la actividad sin pedir nada", async () => {
    vi.stubEnv("PRUEBAS_AGENTE_ENABLED", "");
    Object.assign(respuestas, { "/admin/agents/overview": agentes, "/admin/me": me, [`/admin/agents/${VENTAS}/conversations`]: conversacionesDeAgente });
    await abrir(VENTAS, { tab: "pruebas" });
    expect(nombresDePestanas()).not.toContain("Pruebas");
    expect(llamadas.some((r) => r.includes("/testing"))).toBe(false);
  }, 15_000);

  it("con la bandera encendida, un especialista la muestra con el estado vacío", async () => {
    vi.stubEnv("PRUEBAS_AGENTE_ENABLED", "1");
    Object.assign(respuestas, { "/admin/agents/overview": agentes, "/admin/me": me, [`/admin/agents/${VENTAS}/pruebas`]: listado });
    await abrir(VENTAS, { tab: "pruebas" });
    expect(nombresDePestanas()).toContain("Pruebas");
    expect(screen.getByText("Pon a prueba a tu agente", { selector: "p" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Proponer pruebas" })).toBeTruthy();
    expect(screen.queryByRole("navigation", { name: "Período" })).toBeNull();
  }, 15_000);

  it("el Coordinador no tiene pestaña de pruebas", async () => {
    vi.stubEnv("PRUEBAS_AGENTE_ENABLED", "1");
    const items = agentes.items.map((a) => (a.ref === VENTAS ? { ...a, kind: "core" } : a));
    Object.assign(respuestas, { "/admin/agents/overview": { ...agentes, items }, "/admin/me": me, [`/admin/agents/${VENTAS}/conversations`]: conversacionesDeAgente });
    await abrir(VENTAS);
    expect(nombresDePestanas()).not.toContain("Pruebas");
  }, 15_000);
});
