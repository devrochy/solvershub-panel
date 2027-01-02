// @vitest-environment jsdom
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";

import { FeedbackProviders } from "@/components/ui/providers";
import { violacionesGraves } from "@/lib/testing/axe";
import { CATALOGO_DE_PRUEBA } from "@/lib/testing/asistente-config";
import { RESPUESTAS as RESPUESTAS_BASE } from "@/lib/testing/fixtures";
import { resolverServidor } from "@/lib/testing/servidor";
import type { AgentTemplate } from "@/lib/api/types";

const LARGO = {
  id: "largo_respuesta",
  text: "¿Qué tan largas quieres sus respuestas?",
  help: "",
  type: "option",
  default: "normal",
  options: [
    { id: "cortas", text: "Cortas", help: "Van al grano." },
    { id: "normal", text: "Normales", help: "" },
  ],
} as AgentTemplate["questions"][number];
const PLANTILLAS_DE_PRUEBA: AgentTemplate[] = (["ventas", "agenda"] as const).map((key) => ({
  key,
  name: key === "ventas" ? "Ventas" : "Agenda",
  description: key === "ventas" ? "Vende y toma pedidos" : "Agenda citas y entregas",
  section: key,
  tools: [],
  questions: [LARGO],
  skills: [],
  optional_skills: [],
  available: true,
  missing_skills: [],
  will_enable: [],
  superpowers: [],
  requirements: [],
}));

// Accesibilidad de las páginas principales (HU-UI-04): se renderiza cada página con
// respuestas de prueba del backend y axe no debe encontrar violaciones graves.

// El catálogo de opciones con el guion del asistente (HU-CFG-11) para ejercitar las secciones de Configuración.
const RESPUESTAS: Record<string, unknown> = {
  ...RESPUESTAS_BASE,
  "/admin/settings/catalog": CATALOGO_DE_PRUEBA,
  // Nuevo agente (HU-AOS-86): dos tipos, uno de ellos ocupado por un agente del negocio.
  "/admin/agent-types": { coordinator: { key: "coordinador", name: "Coordinador", description: "", skill: "core:recepcion", tools: [] }, types: PLANTILLAS_DE_PRUEBA },
};

vi.mock("@/lib/api/server", async (original) => ({
  ...(await original<typeof import("@/lib/api/server")>()),
  apiFetch: vi.fn(async (ruta: string) => {
    const data = RESPUESTAS[ruta.split("?")[0]];
    return data === undefined
      ? { ok: false, status: 404, error: `Sin fixture para ${ruta}` }
      : { ok: true, status: 200, data };
  }),
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => undefined, getAll: () => [], has: () => false }),
  headers: async () => new Headers(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), prefetch: vi.fn(), back: vi.fn() }),
  usePathname: () => "/dashboard",
  useSearchParams: () => new URLSearchParams(),
  redirect: vi.fn(),
  notFound: vi.fn(),
}));

type Pagina = (props: { searchParams: Promise<Record<string, string>>; params: Promise<Record<string, string>> }) => Promise<ReactNode>;

const PAGINAS: [string, () => Promise<{ default: unknown }>, Record<string, string>?][] = [
  ["Iniciar sesión", () => import("@/app/login/page")],
  ["Recuperar contraseña", () => import("@/app/recover/page")],
  ["Activar cuenta", () => import("@/app/invitation/page")],
  ["Resumen", () => import("@/app/(app)/dashboard/page")],
  ["Agentes", () => import("@/app/(app)/agents/page")],
  ["Agentes · Colaboración", () => import("@/app/(app)/agents/collaboration/page")],
  ["Agentes · Nuevo agente", () => import("@/app/(app)/agents/new/page")],
  ["Conversaciones", () => import("@/app/(app)/conversations/page")],
  ["Escalaciones", () => import("@/app/(app)/escalations/page")],
  ["Leads", () => import("@/app/(app)/leads/page")],
  ["Colaboradores", () => import("@/app/(app)/collaborators/page")],
  ["Captar leads", () => import("@/app/(app)/skills/lead-capture/page")],
  ["Conexiones", () => import("@/app/(app)/connections/page")],
  ["Conexiones · Cuadrícula", () => import("@/app/(app)/connections/page"), { vista: "cuadricula" }],
  ["Plan", () => import("@/app/(app)/plan/page")],
  ["Negocios", () => import("@/app/(app)/tenants/page")],
  ["Configuración", () => import("@/app/(app)/settings/page")],
  ["Configuración · Horario y escalamiento", () => import("@/app/(app)/settings/page"), { seccion: "horario" }],
  ["Configuración · Voz y estilo", () => import("@/app/(app)/settings/page"), { seccion: "voz" }],
  ["Configuración · Datos del cliente", () => import("@/app/(app)/settings/page"), { tab: "datos-cliente" }],
  ["Cobranza", () => import("@/app/(app)/collections/page")],
  ["Suscripciones · Resumen", () => import("@/app/(app)/subscriptions/page")],
  ["Suscripciones · Lista", () => import("@/app/(app)/subscriptions/list/page")],
  ["Suscripciones · Clientes", () => import("@/app/(app)/subscriptions/customers/page")],
  ["Suscripciones · Pagos", () => import("@/app/(app)/subscriptions/payments/page")],
  ["Suscripciones · Planes", () => import("@/app/(app)/subscriptions/plans/page")],
  ["Agenda", () => import("@/app/(app)/calendar/page")],
  ["Plantillas con opciones", () => import("@/app/(app)/option-templates/page")],
  ["Mensajes", () => import("@/app/(app)/messages/page")],
  ["Plantilla con opciones · Editor", () => import("@/app/(app)/option-templates/[clave]/page")],
];

beforeAll(() => {
  // jsdom no trae matchMedia ni ResizeObserver; algunos componentes del cliente los usan.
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
  // Lo que el cliente pide al BFF de packs (`/api/pack/<...>` → `/pack/<...>`, p. ej. la grilla de la
  // Agenda) sale de los mismos fixtures; sin esto, la URL relativa reventaba en undici con
  // «Failed to parse URL» en stderr. El resto sigue fallando como en un fetch sin red.
  vi.stubGlobal(
    "fetch",
    vi.fn(async (entrada: RequestInfo | URL) => {
      const url = String(entrada instanceof Request ? entrada.url : entrada);
      const data = url.startsWith("/api/pack/") ? RESPUESTAS[url.slice("/api".length).split("?")[0]] : undefined;
      if (data === undefined) throw new TypeError(`Sin fixture para ${url}`);
      return Response.json(data);
    }),
  );
});

afterAll(() => {
  vi.unstubAllGlobals();
});

afterEach(cleanup);

describe("accesibilidad de las páginas principales", () => {
  it.each(PAGINAS)("%s no tiene violaciones graves de axe", async (_nombre, cargar, consulta) => {
    const Pagina = (await cargar()).default as Pagina;
    const arbol = await resolverServidor(await Pagina({ searchParams: Promise.resolve(consulta ?? {}), params: Promise.resolve({ clave: "confirmar_cita" }) }));
    const { container } = render(<FeedbackProviders>{arbol}</FeedbackProviders>);

    expect(container.querySelector("h1"), "la página tiene su h1").not.toBeNull();
    expect(await violacionesGraves(container)).toEqual([]);
  }, 15_000);
});
