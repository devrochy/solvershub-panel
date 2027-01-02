// @vitest-environment jsdom
import type { ReactNode } from "react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";

import { FeedbackProviders } from "@/components/ui/providers";
import type { LeadDetail, Me, Order } from "@/lib/api/types";
import { escalaciones, leads, me as sesionDueno } from "@/lib/testing/fixtures";
import { resolverServidor } from "@/lib/testing/servidor";

// HU-CRM-20: Pedidos y Escalaciones enlazan a la ficha del cliente solo si la sesión ve Clientes.

const respuestas: Record<string, { data: unknown; total?: number }> = {};
const llamadas: string[] = [];

vi.mock("@/lib/api/server", async (original) => ({
  ...(await original<typeof import("@/lib/api/server")>()),
  getBusinessCurrency: async () => "COP",
  getBusinessTimezone: async () => "America/Bogota",
  apiFetch: vi.fn(async (ruta: string) => {
    llamadas.push(ruta);
    const r = respuestas[ruta.split("?")[0]];
    return r === undefined ? { ok: false, status: 404, error: "sin fixture" } : { ok: true, status: 200, ...r };
  }),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), prefetch: vi.fn(), back: vi.fn() }),
  usePathname: () => "/commerce/orders",
  useSearchParams: () => new URLSearchParams(),
}));

beforeAll(() => {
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

const PEDIDO: Order = {
  id: "ped-1",
  public_order_number: "OC-0007",
  customer_id: "cli-1",
  customer_name: "Ana Prueba",
  total: 50000,
  status: "despachado",
  payment_status: "pagado",
  origin: "agente",
      awaiting_confirmation: false,
      can_reopen_and_confirm: false,
    payment_method: "transferencia",
  delivery_method: "domicilio",
  delivery_full_name: "Ana P.",
  delivery_address: "Calle 1",
  created_at: "2026-10-20T10:00:00Z",
  line_items: [{ name: "Camisa", quantity: 1, unit_price: 50000 }],
};

const SIN_CLIENTES: Me = { ...sesionDueno, permissions: { pack_commerce: "write", escalations: "write" } };

type Pagina = (p: { searchParams: Promise<Record<string, string>> }) => Promise<ReactNode>;

async function pintar(pagina: Pagina, sp: Record<string, string> = {}) {
  const arbol = await resolverServidor(await pagina({ searchParams: Promise.resolve(sp) }));
  render(<FeedbackProviders>{arbol}</FeedbackProviders>);
}

describe("/commerce/orders", () => {
  const pedidos = async () => (await import("@/app/(app)/commerce/orders/page")).default as unknown as Pagina;

  it("la fila abre el pedido en un cajón, que enlaza a la ficha del cliente en la pestaña Ventas", async () => {
    respuestas["/pack/commerce/orders"] = { data: [PEDIDO], total: 1 };
    respuestas["/admin/me"] = { data: sesionDueno };
    await pintar(await pedidos());

    const fila = screen.getAllByRole("link", { name: "Abrir el pedido OC-0007 de Ana Prueba" })[0];
    expect(fila.getAttribute("href")).toBe("/commerce/orders?pedido=ped-1");
    cleanup();

    await pintar(await pedidos(), { pedido: "ped-1" });
    const cajon = await screen.findByRole("dialog");
    expect(within(cajon).getByRole("link", { name: "Ver la ficha de Ana Prueba" }).getAttribute("href")).toBe(
      "/leads?cliente=cli-1&agente=ventas",
    );
    // Despachado: el paso siguiente es entregarlo, y cancelar queda en «Más acciones».
    expect(within(cajon).getByRole("button", { name: "Marcar como entregado" })).toBeTruthy();
    expect(within(cajon).getByRole("button", { name: "Más acciones del pedido OC-0007" })).toBeTruthy();
  });

  it("sin acceso a Clientes el cajón no enlaza a la ficha", async () => {
    respuestas["/pack/commerce/orders"] = { data: [PEDIDO], total: 1 };
    respuestas["/admin/me"] = { data: SIN_CLIENTES };
    await pintar(await pedidos(), { pedido: "ped-1" });

    const cajon = await screen.findByRole("dialog");
    expect(within(cajon).getByText("Ana Prueba")).toBeTruthy();
    expect(within(cajon).queryByRole("link", { name: /Ver la ficha/ })).toBeNull();
  });

  describe("pedido de la tienda (HU-TDA-07)", () => {
    const TIENDA = { ...PEDIDO, origin: "tienda", status: "abierto", payment_status: "pendiente", payment_method: "efectivo_contraentrega", awaiting_confirmation: true };
    const abrir = async (detalle?: object) => {
      respuestas["/pack/commerce/orders"] = { data: [TIENDA], total: 1 };
      respuestas["/admin/me"] = { data: sesionDueno };
      if (detalle) respuestas["/pack/commerce/orders/ped-1"] = { data: { ...TIENDA, returns: [], has_invoice: false, ...detalle } };
      await pintar(await pedidos(), { pedido: "ped-1" });
      return within(await screen.findByRole("dialog"));
    };

    it("muestra el contacto y no enlaza una ficha que todavía no existe", async () => {
      const cajon = await abrir({ buyer_phone: "+573000000000", buyer_email: "ana@example.com", delivery_city: "Manizales", customer_visible: false });
      expect(cajon.getByRole("link", { name: "Llamar" }).getAttribute("href")).toBe("tel:+573000000000");
      expect(cajon.getByRole("link", { name: "Escribir por WhatsApp" }).getAttribute("href")).toBe("https://wa.me/573000000000");
      expect(cajon.getByText("ana@example.com")).toBeTruthy();
      expect(cajon.getByText("Tienda")).toBeTruthy();
      expect(screen.getAllByText(/^OC-0007 · Tienda · /).length).toBeGreaterThan(0);
      expect(cajon.getByText(/Calle 1, Manizales/)).toBeTruthy();
      expect(cajon.queryByRole("link", { name: /Ver la ficha/ })).toBeNull();
    });

    it("ya confirmado, enlaza la ficha", async () => {
      const cajon = await abrir({ buyer_phone: "+573000000000", customer_visible: true });
      expect(cajon.getByRole("link", { name: "Ver la ficha de Ana Prueba" })).toBeTruthy();
    });

    it("si el contacto no carga o ya se borró, lo dice y el pedido se abre igual", async () => {
      expect((await abrir()).getByText(/No pudimos cargar el contacto/)).toBeTruthy();
      cleanup();
      expect((await abrir({ buyer_phone: null, buyer_email: null, customer_visible: false })).getByText(/ya no guarda los datos del comprador/)).toBeTruthy();
    });

    it("uno del asistente pide el detalle por sus devoluciones, sin mostrar el contacto de la tienda", async () => {
      respuestas["/pack/commerce/orders"] = { data: [PEDIDO], total: 1 };
      respuestas["/pack/commerce/orders/ped-1"] = { data: { ...PEDIDO, returns: [], has_invoice: false, buyer_phone: "+573000000000", customer_visible: false } };
      respuestas["/admin/me"] = { data: sesionDueno };
      await pintar(await pedidos(), { pedido: "ped-1" });
      expect(llamadas).toContain("/pack/commerce/orders/ped-1");
      const cajon = within(await screen.findByRole("dialog"));
      expect(cajon.queryByRole("link", { name: "Llamar" })).toBeNull();
      expect(cajon.getByRole("link", { name: "Ver la ficha de Ana Prueba" })).toBeTruthy();
    });
  });

  it("el cajón sigue abierto si el pedido ya no está en la lista filtrada (A-32)", async () => {
    const id = "00000000-0000-4000-8000-0000000000aa";
    respuestas["/admin/me"] = { data: sesionDueno };
    respuestas["/pack/commerce/orders"] = { data: [], total: 0 };
    respuestas[`/pack/commerce/orders/${id}`] = { data: { ...PEDIDO, id, returns: [], customer_visible: true } };
    await pintar((await import("@/app/(app)/commerce/orders/page")).default as Pagina, { estado: "confirmado", pedido: id });
    expect((await screen.findByRole("dialog")).textContent).toContain("OC-0007");
  });

  it("marcar como entregado manda el estado nuevo al servidor", async () => {
    respuestas["/pack/commerce/orders"] = { data: [PEDIDO], total: 1 };
    respuestas["/admin/me"] = { data: sesionDueno };
    const fetchOriginal = globalThis.fetch;
    // El cajón de un pedido por transferencia también pide su comprobante (HU-COM-22): se responde aparte.
    const envio = vi.fn(async (url: string) =>
      url.endsWith("/payment-proofs")
        ? new Response(JSON.stringify({ order_id: "ped-1", payment_status: "pendiente", payment_method: "transferencia", payment_status_changed_at: null, payment_status_reason: null, items: [] }), { status: 200 })
        : new Response(null, { status: 204 }),
    );
    globalThis.fetch = envio as unknown as typeof fetch;
    try {
      await pintar(await pedidos(), { pedido: "ped-1" });
      fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Marcar como entregado" }));
      const aEstado = () => envio.mock.calls.filter(([u]) => String(u).endsWith("/status"));
      await waitFor(() => expect(aEstado().length).toBe(1));
      const [url, init] = aEstado()[0] as unknown as [string, RequestInit];
      expect(url).toBe("/api/pack/commerce/orders/ped-1/status");
      expect(JSON.parse(String(init.body))).toEqual({ status: "entregado" });
    } finally {
      globalThis.fetch = fetchOriginal;
    }
  });

  it("pide al backend los filtros y la página, y escribe los estados en español", async () => {
    respuestas["/pack/commerce/orders"] = { data: [PEDIDO], total: 60 };
    respuestas["/admin/me"] = { data: sesionDueno };
    await pintar(await pedidos(), { estado: "despachado", q: "OC-0007", page: "2" });

    const consulta = new URLSearchParams(llamadas.find((l) => l.startsWith("/pack/commerce/orders"))!.split("?")[1]);
    expect(consulta.get("estado")).toBe("despachado");
    expect(consulta.get("q")).toBe("OC-0007");
    expect(consulta.get("limit")).toBe("25");
    expect(consulta.get("offset")).toBe("25");
    // Estado y pago en palabras, no los valores de la API.
    expect(screen.getAllByText("En camino").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Pagado").length).toBeGreaterThan(0);
    expect(screen.queryByText("despachado")).toBeNull();
    // 60 pedidos en total y esta es la página 2 de 25: hay anterior y siguiente.
    expect(screen.getByText(/60 pedidos · página 2/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Siguiente" }).getAttribute("href")).toContain("page=3");
  });

  it("filtrado por cliente muestra un chip que lo quita", async () => {
    respuestas["/pack/commerce/orders"] = { data: [PEDIDO], total: 1 };
    respuestas["/admin/me"] = { data: sesionDueno };
    await pintar(await pedidos(), { cliente: "cli-1", estado: "despachado" });

    const consulta = new URLSearchParams(llamadas.find((l) => l.startsWith("/pack/commerce/orders"))!.split("?")[1]);
    expect(consulta.get("customer_id")).toBe("cli-1");
    const chip = screen.getByRole("link", { name: /Quitar el filtro de cliente Ana Prueba/ });
    expect(chip.getAttribute("href")).toBe("/commerce/orders?estado=despachado");
  });
});

describe("/escalations", () => {
  const pagina = async () => (await import("@/app/(app)/escalations/page")).default as unknown as Pagina;

  it("la fila tiene un solo destino: abre el chat", async () => {
    respuestas["/admin/escalations"] = { data: escalaciones };
    await pintar(await pagina());

    const fila = screen.getAllByRole("row")[1];
    const enlaces = within(fila).getAllByRole("link");
    expect(enlaces).toHaveLength(1);
    expect(enlaces[0].getAttribute("aria-label")).toBe("Abrir el chat de Ana Prueba");
    expect(enlaces[0].getAttribute("href")).toBe("/conversations?c=test-conv-1");
    expect(within(fila).getByText("Ana Prueba")).toBeTruthy();
  });
});

describe("ficha del cliente", () => {
  it("la pestaña Ventas lleva a los pedidos de ESE cliente", async () => {
    const perfil = leads.items[0].perfil;
    const detalle: LeadDetail = {
      id: "cli-1",
      cliente: "Ana Prueba",
      nombre: "Ana",
      canal: "webchat",
      identificador: "webchat:test",
      telefono: perfil.phone ?? null,
      bot_paused: false,
      alta: null,
      conexiones: [],
      ultima_conversacion_id: null,
      datos: [],
      extras: {},
      columns: [],
      perfil,
      agentes: [
        { key: "ventas", name: "Ventas", columns: [{ key: "pedidos", label: "Pedidos", value: 3 }], editables: [] },
        { key: "agenda", name: "Agenda", columns: [{ key: "tipo", label: "Tipo frecuente", value: null }], editables: [] },
        { key: "suscripciones", name: "Suscripciones", columns: [{ key: "sub_plan", label: "Plan", value: "Básico" }], editables: [] },
        { key: "cobranza", name: "Cobranza", columns: [{ key: "saldo", label: "Saldo", value: 10 }], editables: [] },
      ],
      campos_perfil: [],
      editables: [],
    };
    respuestas["/admin/leads"] = { data: leads };
    respuestas["/admin/conversations/connections"] = { data: [] };
    respuestas["/admin/me"] = { data: sesionDueno };
    respuestas["/admin/leads/cli-1"] = { data: detalle };
    const fetchOriginal = globalThis.fetch;
    globalThis.fetch = vi.fn(
      async () => new Response(JSON.stringify({ items: [], next_cursor: null, partial: false }), { status: 200 }),
    ) as unknown as typeof fetch;
    try {
      const Leads = (await import("@/app/(app)/leads/page")).default as unknown as Pagina;
      // panel#216: sin datos hay mensaje y no guiones, y cada módulo tiene su enlace.
      await pintar(Leads, { cliente: "cli-1", agente: "agenda" });
      expect(screen.getByText(/Agenda todavía no tiene datos de este cliente/)).toBeTruthy();
      expect(screen.queryByText("Tipo frecuente")).toBeNull();
      expect(screen.getByRole("link", { name: "Abrir en Agenda" }).getAttribute("href")).toBe("/calendar");
      cleanup();
      await pintar(Leads, { cliente: "cli-1", agente: "suscripciones" });
      expect(screen.getByRole("link", { name: "Abrir en Suscripciones" }).getAttribute("href")).toBe("/subscriptions/list");
      cleanup();
      await pintar(Leads, { cliente: "cli-1", agente: "ventas" });
    } finally {
      globalThis.fetch = fetchOriginal;
    }

    const enlace = screen.getByRole("link", { name: "Ver sus pedidos" });
    expect(enlace.getAttribute("href")).toBe("/commerce/orders?cliente=cli-1");
    expect(screen.queryByRole("link", { name: "Abrir en Ventas" })).toBeNull();
  });
});
