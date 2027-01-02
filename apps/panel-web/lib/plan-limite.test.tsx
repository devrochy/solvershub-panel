// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";

import { EditorDeAgente } from "@/components/domain/agentes/recorrido/editor-de-agente";
import { NewCollaboratorDialog } from "@/app/(app)/collaborators/_components/new-collaborator-dialog";
import { FeedbackProviders } from "@/components/ui/providers";
import type { AgentDetail, LlmModelCatalog, PlanResponse, PublishTarget, Superpower } from "@/lib/api/types";
import { plan as planDePrueba } from "@/lib/testing/fixtures";
import { resolverServidor } from "@/lib/testing/servidor";

import {
  avisoDePlanFree,
  avisoDeTopeDeAgentes,
  esLimiteDePlan,
  esPlanFree,
  limitesOrdenados,
  mensajeDeLimiteDePlan,
  RUTA_MEJORAR_PLAN,
} from "./plan-limite";

// HU-BILL-05 (D-35): barras de agentes, colaboradores y crédito en Plan y consumo, y el 409 de tope
// del plan en el editor de agentes (al publicar) y en Colaboradores (al invitar).

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), replace: vi.fn(), push: vi.fn() }),
  usePathname: () => "/plan",
}));

const respuestaDelPlan = vi.hoisted(() => ({ actual: null as unknown }));
vi.mock("@/lib/api/server", async (original) => ({
  ...(await original<typeof import("@/lib/api/server")>()),
  apiFetch: vi.fn(async () => ({ ok: true, status: 200, data: respuestaDelPlan.actual })),
}));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("reglas del plan por agentes (lógica pura)", () => {
  it("reconoce el 409 de tope del plan por su code", () => {
    expect(esLimiteDePlan("plan_limit_agentes")).toBe(true);
    expect(esLimiteDePlan("plan_limit_colaboradores")).toBe(true);
    expect(esLimiteDePlan("conflict")).toBe(false);
    expect(esLimiteDePlan(undefined)).toBe(false);
  });

  it("reconoce los 409 del plan v3: topes nuevos y lo que el plan no incluye (HU-BILL-19)", () => {
    for (const code of ["plan_limit_conexiones", "plan_limit_correos", "plan_channel_not_included", "plan_plugin_not_included", "plan_feature_not_included"]) {
      expect(esLimiteDePlan(code)).toBe(true);
    }
    // Otros 409 de Conexiones no se confunden con el plan.
    for (const code of ["cuenta_en_otro_negocio", "conexion_pausada", "sender_ya_conectado", "plan_not_found", "plan_channel", ""]) {
      expect(esLimiteDePlan(code)).toBe(false);
    }
    expect(esLimiteDePlan(null)).toBe(false);
  });

  it("el mensaje del aviso es el de la API, solo si el error es del plan", () => {
    const canal = { error: "Tu plan Basic no incluye Instagram. Mejora tu plan para conectarlo.", code: "plan_channel_not_included", details: { channel: "instagram", plan: "basic" } };
    expect(mensajeDeLimiteDePlan(canal)).toBe(canal.error);
    expect(mensajeDeLimiteDePlan({ code: "plan_feature_not_included" })).toBe("Tu plan no incluye esto.");
    expect(mensajeDeLimiteDePlan({ code: "plan_limit_conexiones", error: "" }, "Llegaste al tope de conexiones.")).toBe("Llegaste al tope de conexiones.");
    expect(mensajeDeLimiteDePlan({ code: "conexion_pausada", error: "La conexión está pausada." })).toBeNull();
    expect(mensajeDeLimiteDePlan({ error: "Sin code" })).toBeNull();
    expect(mensajeDeLimiteDePlan(null)).toBeNull();
  });

  it("topes del catálogo en el orden del plan v3, sin las métricas de volumen", () => {
    expect(
      limitesOrdenados({ mensajes: 10, conocimiento_mb: 100, correos: 1, conversaciones: 500, colaboradores: 5, conexiones: 2, agentes: 2, documentos: 20, clientes: 1000 }).map(([k]) => k),
    ).toEqual(["agentes", "colaboradores", "clientes", "conexiones", "correos", "documentos", "conocimiento_mb"]);
  });

  it("avisa del tope de agentes solo cuando no queda cupo", () => {
    expect(avisoDeTopeDeAgentes({ used: 1, limit: 1, allowed: false })).toMatch(/ya tienes 1.*Mejora tu plan/);
    expect(avisoDeTopeDeAgentes({ used: 1, limit: 2, allowed: true })).toBeNull();
    expect(avisoDeTopeDeAgentes({ used: 99, limit: null, allowed: true })).toBeNull();
    expect(avisoDeTopeDeAgentes(null)).toBeNull();
    expect(avisoDeTopeDeAgentes(undefined)).toBeNull();
  });
});

describe("Consumo y plan (rediseño B)", () => {
  it("con el período sin pagar no anuncia la renovación siguiente (A-76)", async () => {
    const { default: PlanPage } = await import("@/app/(app)/plan/page");
    const ver = async (estado: string) => {
      respuestaDelPlan.actual = { ...planDePrueba, cobro: { estado, plan_id: "basic", monto_cop: 129000, inicio: "2027-02-01", fin: "2027-03-01", disponible_desde: null } } as unknown as PlanResponse;
      const r = render(<FeedbackProviders>{await resolverServidor(await PlanPage({ searchParams: Promise.resolve({}) }))}</FeedbackProviders>);
      const texto = r.container.textContent ?? "";
      r.unmount();
      return texto;
    };
    expect(await ver("al_dia")).toMatch(/se renueva el/);
    const pendiente = await ver("pendiente");
    expect(pendiente).not.toMatch(/se renueva el/);
    expect(pendiente).not.toContain("null");
  });

  it("el crédito en palabras, el reparto y los topes con lo que pasa al llegar (CYP-02 a 04)", async () => {
    respuestaDelPlan.actual = planDePrueba satisfies PlanResponse;
    const { default: PlanPage } = await import("@/app/(app)/plan/page");
    render(<FeedbackProviders>{await resolverServidor(await PlanPage({ searchParams: Promise.resolve({}) }))}</FeedbackProviders>);
    // Crédito medido (HU-BILL-04/06): lo que queda, sin aviso por debajo del 80 %.
    expect(screen.getByRole("heading", { name: "Te quedan 10.766 créditos" })).toBeTruthy();
    expect(screen.queryByRole("status")).toBeNull();
    const reparto = screen.getByRole("region", { name: "En qué se usó el crédito" });
    expect(within(reparto).getAllByRole("listitem").map((li) => li.textContent)).toEqual([
      "Respuestas del asistente (IA)1.100 · 89 %",
      "Plantillas enviadas130 · 11 %",
      "Notas de voz5 · 0 %",
    ]);
    expect(screen.getByRole("link", { name: "Ventas" }).getAttribute("href")).toBe("/agents/00000000-0000-4000-8000-0000000000a1");
    // Los topes estructurales del plan v3 («X de Y»), sin barras de conversaciones, audios, imágenes ni mensajes.
    const incluye = screen.getByRole("region", { name: "Lo que incluye tu plan" });
    expect(within(incluye).getAllByRole("progressbar").map((b) => b.getAttribute("aria-label"))).toEqual([
      "Agentes publicados",
      "Personas del equipo",
      "Clientes",
      "Conexiones de canales",
      "Correos conectados",
    ]);
    expect(within(incluye).getByText("1 de 2")).toBeTruthy();
    expect(within(incluye).getByText("0 de 1")).toBeTruthy();
    expect(screen.queryByText(/conversaciones del mes|notas de voz del mes|imágenes del mes|mensajes del mes|USD/i)).toBeNull();
    expect(within(incluye).getByText(/No puedes publicar otro agente/)).toBeTruthy();
    expect(within(incluye).getByRole("link", { name: "Mejorar mi plan" }).getAttribute("href")).toBe(`${RUTA_MEJORAR_PLAN}?ver=planes`);
  });
});

describe("crédito mensual medido (HU-BILL-04/06)", () => {
  const conCredito = (used: number | null, percent: number | null): PlanResponse => ({
    ...planDePrueba,
    credit: { ...planDePrueba.credit!, used, percent },
  });

  it.each([
    [82, /^Vas al 82 %/],
    [100, /^El crédito se acabó$/],
  ])("al %i %% la página muestra el aviso y la barra sigue", async (percent, titulo) => {
    respuestaDelPlan.actual = conCredito(percent * 200, percent);
    const { default: PlanPage } = await import("@/app/(app)/plan/page");
    render(<FeedbackProviders>{await resolverServidor(await PlanPage({ searchParams: Promise.resolve({}) }))}</FeedbackProviders>);
    expect(within(screen.getByRole("status")).getByText(titulo)).toBeTruthy();
    expect(screen.getByRole("progressbar", { name: "Crédito usado" })).toBeTruthy();
  });

  it("si el core no pudo medir, la barra queda vacía con «medición pendiente»", async () => {
    respuestaDelPlan.actual = { ...planDePrueba, credit: { limit: 20000, used: null, percent: null } };
    const { default: PlanPage } = await import("@/app/(app)/plan/page");
    render(<FeedbackProviders>{await resolverServidor(await PlanPage({ searchParams: Promise.resolve({}) }))}</FeedbackProviders>);
    expect(screen.getByText(/La medición del consumo llega pronto/)).toBeTruthy();
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.queryByRole("progressbar", { name: "Crédito usado" })).toBeNull();
  });
});

describe("409 de tope del plan", () => {
  const fetchMock = vi.fn();
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });

  const limite = (code: string, error: string) =>
    new Response(JSON.stringify({ error, code }), { status: 409 });

  it("el editor explica el tope de agentes al publicar y ofrece mejorar el plan", async () => {
    const poder: Superpower = {
      id: "pack_commerce.tomar_pedido",
      version: "1.2.0",
      skill: "pack_commerce",
      title: "Tomar un pedido",
      description: "",
      phrases: ["a", "b", "c"].map((x) => `pedido ${x}`), group: "ventas", group_label: "Ventas",
    };
    const agente = {
      id: "11111111-1111-4111-8111-111111111111",
      key: "ventas",
      kind: "specialist",
      contract: "agentspec/3",
      name: "Ventas",
      description: "",
      status: "active",
      latest_version: null,
      created_at: "2026-10-18T00:00:00Z",
      draft: {
        content: {
          contract: "agentspec/3",
          description: "Ventas",
          persona: { inheritConnectionVoice: true, maxLength: 500, forbiddenPhrases: [] },
          model: { primary: "deepseek-flash", temperature: 0.3, fallback: "gpt-4o-mini" },
          procedures: [{ id: poder.id, version: "^1.0" }],
          memory: { shortTermTurns: 30, readScopes: ["customer", "connection", "tenant"], writeNamespaces: [] },
          tools: [{ tool: "crear_pedido", enabled: true }],
        },
        lock_version: 1,
        base_version_id: null,
        updated_at: "2026-10-18T00:00:00Z",
      },
      versions: [],
    } as unknown as AgentDetail;
    const modelos = {
      items: [], total: 0, page: 1, page_size: 100, has_more: false, provider: "deepseek", byok_model: null,
      avg_input_tokens: null, avg_output_tokens: null, sample_turns: 0, min_phrases: 3, business_model: "deepseek-flash",
    } as LlmModelCatalog;
    const conexion: PublishTarget = {
      connection_id: "22222222-2222-4222-8222-222222222222",
      label: "WhatsApp tienda",
      channel: "whatsapp",
      installed: false,
      covers_skills: true,
      missing_skills: [],
      active_release_id: null,
      acceso: "publico",
    };
    fetchMock.mockResolvedValueOnce(
      limite("plan_limit_agentes", "Tu plan permite 1 agente(s) publicado(s) y ya tienes 1. Mejora tu plan para crear otro agente."),
    );
    render(
      <FeedbackProviders>
        <EditorDeAgente agente={agente} superpoderes={[poder]} modelos={modelos} destinos={[conexion]} destinosError={null} puedeActivar />
      </FeedbackProviders>,
    );
    fireEvent.click(screen.getAllByRole("button", { name: /^Publicar$/ })[0]);
    fireEvent.click(screen.getByRole("button", { name: "Publicar versión" }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    // El mensaje sale en el aviso junto al botón (con el enlace) y en el toast.
    const enlace = await screen.findByRole("link", { name: "Mejorar mi plan" });
    const aviso = enlace.closest("[role=alert]") as HTMLElement;
    expect(aviso.textContent).toMatch(/permite 1 agente/);
    expect(enlace.getAttribute("href")).toBe(RUTA_MEJORAR_PLAN);
  });

  it("Colaboradores explica el tope al invitar, no cierra el diálogo y ofrece mejorar el plan", async () => {
    fetchMock.mockImplementation(async (input: string | URL | Request) => {
      const url = String(input);
      if (url.includes("/exists")) return new Response(JSON.stringify({ existe: false }), { status: 200 });
      if (url.includes("/username-available")) return new Response(JSON.stringify({ disponible: true }), { status: 200 });
      return limite("plan_limit_colaboradores", "Tu plan permite 2 colaborador(es) y ya tienes 2, contando las invitaciones pendientes.");
    });
    render(
      <FeedbackProviders>
        <NewCollaboratorDialog />
      </FeedbackProviders>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Invitar a alguien" }));
    const dialogo = await screen.findByRole("dialog");
    fireEvent.change(within(dialogo).getByLabelText(/Correo/), { target: { value: "ana@x.test" } });
    fireEvent.click(within(dialogo).getByRole("button", { name: "Continuar" }));
    fireEvent.change(await within(dialogo).findByLabelText(/Nombre completo/), { target: { value: "Ana Pérez" } });
    fireEvent.change(within(dialogo).getByLabelText(/^Usuario/), { target: { value: "ana.perez" } });
    await within(dialogo).findByText("Disponible");
    fireEvent.change(within(dialogo).getByLabelText(/^Contraseña/), { target: { value: "clave-larga-1" } });
    fireEvent.click(within(dialogo).getByRole("button", { name: "Crear la cuenta" }));
    const aviso = await within(dialogo).findByText(/permite 2 colaborador/);
    const caja = aviso.closest("[role=alert]") as HTMLElement;
    expect(within(caja).getByRole("link", { name: "Mejorar mi plan" }).getAttribute("href")).toBe(RUTA_MEJORAR_PLAN);
    expect(screen.queryByRole("dialog")).not.toBeNull();
  });
});


describe("aviso permanente de plan Free (HU-BILL-15)", () => {
  const free = {
    plan_id: "free",
    plan_name: "Free",
    status: "trialing",
    days_left: 12,
    trial_ends_at: null,
    has_plan: true,
  };

  it("reconoce Free y los negocios sin suscripción", () => {
    expect(esPlanFree(free)).toBe(true);
    expect(esPlanFree({ ...free, has_plan: false })).toBe(true);
    expect(esPlanFree({ ...free, plan_id: "basic", plan_name: "Basic" })).toBe(false);
    expect(esPlanFree(null)).toBe(false);
  });

  it("cuenta los días de prueba en singular y plural", () => {
    expect(avisoDePlanFree(free)?.texto).toContain("Te quedan 12 días de prueba.");
    expect(avisoDePlanFree({ ...free, days_left: 1 })?.texto).toContain("Te queda 1 día de prueba.");
  });

  it("cambia a peligro cuando la prueba venció", () => {
    const aviso = avisoDePlanFree({ ...free, status: "expired" });
    expect(aviso).toMatchObject({ tono: "danger", titulo: "Tu plan Free terminó" });
    expect(avisoDePlanFree({ ...free, status: "past_due" })?.tono).toBe("danger");
  });

  it("no avisa en un plan pago", () => {
    expect(avisoDePlanFree({ ...free, plan_id: "premium", plan_name: "Premium" })).toBeNull();
  });
});
