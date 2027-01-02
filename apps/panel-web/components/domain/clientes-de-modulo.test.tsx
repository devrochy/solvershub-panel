// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";

import { ClientesDeModulo, columnasDeLaLista, consultaClientesDeModulo } from "@/components/domain/clientes-de-modulo";
import { FeedbackProviders } from "@/components/ui/providers";
import type { LeadsResponse, Me } from "@/lib/api/types";
import { leads, me } from "@/lib/testing/fixtures";
import { resolverServidor } from "@/lib/testing/servidor";

// HU-CRM-17 (SPEC-33): Ventas › Clientes operable. Pestañas por etapa con contador, filtros declarados por
// el pack, orden, chips, última actividad, acciones por fila, estados vacíos y tarjetas en móvil.

const respuestas: Record<string, unknown> = {};
const llamadas: string[] = [];

vi.mock("@/lib/api/server", async (original) => ({
  ...(await original<typeof import("@/lib/api/server")>()),
  apiFetch: vi.fn(async (ruta: string) => {
    llamadas.push(ruta);
    const data = respuestas[ruta.split("?")[0]];
    return data === undefined ? { ok: false, status: 404, error: "sin fixture" } : { ok: true, status: 200, data };
  }),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), prefetch: vi.fn(), back: vi.fn() }),
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
}));

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  window.HTMLElement.prototype.hasPointerCapture = () => false;
  window.HTMLElement.prototype.releasePointerCapture = () => undefined;
  window.HTMLElement.prototype.setPointerCapture = () => undefined;
  window.HTMLElement.prototype.scrollIntoView = () => undefined;
});

afterEach(() => {
  cleanup();
  llamadas.length = 0;
  for (const k of Object.keys(respuestas)) delete respuestas[k];
});

const ETAPAS = [
  { value: "nuevo", label: "Nuevo" },
  { value: "calificado", label: "Calificado" },
  { value: "contactado", label: "Contactado" },
  { value: "convertido", label: "Convertido" },
  { value: "perdido", label: "Perdido" },
];
const FILTROS: LeadsResponse["filters"] = [
  { key: "estado_lead", label: "Estado del lead", options: ETAPAS },
  { key: "clasificacion", label: "Clasificación", options: [{ value: "fiel", label: "Fiel" }, { value: "nuevo", label: "Nuevo" }] },
];
const AGENTES: LeadsResponse["agents"] = [
  { key: "general", name: "General", icon: "bot", columns: [] },
  {
    key: "ventas",
    name: "Ventas",
    icon: "shopping-cart",
    columns: [{ key: "pedidos", label: "Pedidos" }],
  },
  // El lead es del core desde ADR-0193: sus columnas llegan en el agente `leads` y la lista de Ventas las suma.
  { key: "leads", name: "Lead", icon: "user-plus", columns: [{ key: "estado_lead", label: "Estado del lead" }] },
];
const FACETAS: NonNullable<LeadsResponse["facetas"]> = [
  { key: "estado_lead", counts: { nuevo: 4, calificado: 2, contactado: 0, convertido: 1, perdido: 0 }, sin_valor: 3, total: 10 },
];

const base = leads.items[0];
const ANA = {
  ...base,
  id: "ana-id",
  agentes: ["general", "ventas"],
  ultima_actividad: new Date(Date.now() - 3 * 60_000).toISOString(),
  extras: { estado_lead: "Calificado", pedidos: 3 },
};
const SIN_TELEFONO = {
  ...base,
  id: "beto-id",
  cliente: "Beto",
  perfil: { ...base.perfil, nombre_visible: "Beto Sin Teléfono", phone: null, phone_e164: null, phone_indicativo: null, phone_local: null },
  agentes: ["general", "ventas"],
  ultima_actividad: null,
  extras: { estado_lead: null, pedidos: 0 },
};

const OPERABLE: { etapa: string; filtros: string[]; pluginDeEtapa?: string; motivoDePerdida?: string; valor?: string } = {
  etapa: "estado_lead",
  filtros: ["clasificacion"],
};

function responder(extra: Partial<LeadsResponse> = {}, yo: Me = me) {
  respuestas["/admin/leads"] = { ...leads, filters: FILTROS, facetas: FACETAS, agents: AGENTES, items: [ANA, SIN_TELEFONO], total: 2, ...extra };
  respuestas["/admin/me"] = yo;
}

async function pintar(sp: Parameters<typeof ClientesDeModulo>[0]["sp"] = {}, operable: typeof OPERABLE | null = OPERABLE) {
  const arbol = await resolverServidor(
    await ClientesDeModulo({
      agente: "ventas",
      basePath: "/commerce/customers",
      titulo: "Clientes de Ventas",
      descripcion: "Descripción",
      sp,
      vacioDescripcion: "Cuando Ventas atienda al primer cliente aparecerá aquí.",
      operable: operable ?? undefined,
    }),
  );
  return render(<FeedbackProviders>{arbol}</FeedbackProviders>);
}

function abrirFiltrosAvanzados() {
  fireEvent.click(screen.getByRole("button", { name: /Más filtros/ }));
}

it("«Limpiar todo» también vacía los campos del formulario, no solo la lista (A-33)", async () => {
  responder();
  const pagina = async (sp: Parameters<typeof ClientesDeModulo>[0]["sp"]) => (
    <FeedbackProviders>
      {await resolverServidor(await ClientesDeModulo({ agente: "ventas", basePath: "/commerce/customers", titulo: "Clientes", descripcion: "", sp, vacioDescripcion: "", operable: OPERABLE }))}
    </FeedbackProviders>
  );
  const { container, rerender } = render(await pagina({ q: "ana" }));
  const busqueda = () => container.querySelector<HTMLInputElement>("input[name=q]")!.value;
  expect(busqueda()).toBe("ana");
  rerender(await pagina({}));
  expect(busqueda()).toBe("");
});

describe("consultaClientesDeModulo", () => {
  it("sin operable solo lleva agente, búsqueda y página (Agenda no cambia)", () => {
    const qs = consultaClientesDeModulo("agenda", { q: " ana ", page: "2", filtro: "estado_lead:nuevo", orden: "nombre" });
    expect(qs.toString()).toBe("agente=agenda&q=ana&page=2");
  });

  it("operable suma filtros del pack, orden válido y los contadores de la etapa", () => {
    const qs = consultaClientesDeModulo("ventas", { filtro: ["estado_lead:nuevo", "x"], orden: "actividad" }, OPERABLE);
    expect(qs.getAll("filtro")).toEqual(["estado_lead:nuevo"]);
    expect(qs.get("orden")).toBe("actividad");
    expect(qs.get("facetas")).toBe("estado_lead");
  });

  it("descarta un orden desconocido y no manda el orden por defecto", () => {
    expect(consultaClientesDeModulo("ventas", { orden: "por-el-color" }, OPERABLE).has("orden")).toBe(false);
    expect(consultaClientesDeModulo("ventas", { orden: "alta" }, OPERABLE).has("orden")).toBe(false);
  });

  it("la lista global no manda agente, conserva canal y conexión y pide los contadores de con datos", () => {
    const qs = consultaClientesDeModulo(
      undefined,
      { q: "ana", channel: "whatsapp", connection_id: "c-1", filtro: ["lead_datos:con"] },
      { ...OPERABLE, conDatos: "lead_datos" },
    );
    expect(qs.has("agente")).toBe(false);
    expect(qs.get("q")).toBe("ana");
    expect(qs.get("channel")).toBe("whatsapp");
    expect(qs.get("connection_id")).toBe("c-1");
    expect(qs.getAll("facetas")).toEqual(["estado_lead", "lead_datos"]);
    expect(qs.getAll("filtro")).toEqual(["lead_datos:con"]);
  });

  it("el embudo fuerza «con datos» si no se eligió un filtro de datos", () => {
    const qs = consultaClientesDeModulo(undefined, { vista: "embudo" }, { ...OPERABLE, pluginDeEtapa: "leads", conDatos: "lead_datos" });
    expect(qs.getAll("filtro")).toEqual(["lead_datos:con"]);
    expect(qs.get("page_size")).toBe("1");
  });
});

describe("columnasDeLaLista", () => {
  it("Ventas suma las columnas del lead (ADR-0193) sin repetir clave; otro módulo solo las suyas", () => {
    const agentes: LeadsResponse["agents"] = [
      ...AGENTES,
      { key: "agenda", name: "Agenda", icon: "calendar", columns: [{ key: "proxima_cita", label: "Próxima cita" }] },
    ];
    agentes[1] = { ...agentes[1], columns: [...agentes[1].columns, { key: "estado_lead", label: "Repetida" }] };
    expect(columnasDeLaLista(agentes, "ventas").map((c) => c.key)).toEqual(["pedidos", "estado_lead"]);
    expect(columnasDeLaLista(agentes, "agenda").map((c) => c.key)).toEqual(["proxima_cita"]);
    expect(columnasDeLaLista([], "ventas")).toEqual([]);
  });

  it("Leads en un negocio sin comercio (HU-AOS-70): las del lead del core, sin pedidos ni cotizaciones", () => {
    const sinComercio: LeadsResponse["agents"] = [
      {
        key: "leads",
        name: "Leads",
        icon: "target",
        columns: [
          { key: "estado_lead", label: "Estado del lead" },
          { key: "seguimiento_nota", label: "Próxima acción" },
          { key: "origen", label: "Origen" },
          { key: "negocio", label: "Negocio" },
        ],
      },
      { key: "suscripciones", name: "Suscripciones", icon: "repeat", columns: [{ key: "plan", label: "Plan" }] },
    ];
    const claves = columnasDeLaLista(sinComercio, "leads").map((c) => c.key);
    expect(claves).toEqual(["estado_lead", "seguimiento_nota", "origen", "negocio"]);
    expect(claves.some((k) => /pedido|cotiz/.test(k))).toBe(false);
  });
});

describe("Ventas › Clientes operable", () => {
  it("muestra la etapa en un select con contador, marca la actual y avisa de los sin etapa", async () => {
    responder();
    await pintar({ filtro: "estado_lead:calificado", q: "ana" });

    const pedida = new URL(llamadas[0], "http://local");
    expect(pedida.searchParams.get("facetas")).toBe("estado_lead");
    expect(pedida.searchParams.getAll("filtro")).toEqual(["estado_lead:calificado"]);

    const etapa = screen.getByLabelText("Etapa") as HTMLSelectElement;
    expect(etapa.value).toBe("estado_lead:calificado");
    const opciones = within(etapa).getAllByRole("option").map((o) => o.textContent);
    expect(opciones).toContain("Todas (10)");
    expect(opciones).toContain("Nuevo (4)");
    expect(opciones).toContain("Calificado (2)");
    expect(within(etapa).getByRole("option", { name: "Sin etapa (3)" }).hasAttribute("disabled")).toBe(true);
  });

  it("pinta la etapa como texto, la última actividad y no repite la columna del pack", async () => {
    responder();
    await pintar();

    const cabeceras = screen.getAllByRole("columnheader").map((c) => c.textContent);
    expect(cabeceras).toEqual(expect.arrayContaining(["Cliente", "Etapa", "Última actividad", "Pedidos"]));
    expect(cabeceras).not.toContain("Estado del lead");

    const [, ana, beto] = screen.getAllByRole("row");
    expect(within(ana).getByText("Calificado")).toBeTruthy();
    expect(within(ana).getByText("Hace 3 min")).toBeTruthy();
    expect(within(beto).getByText("Sin lead de venta")).toBeTruthy();
    expect(within(beto).getByText("Sin mensajes")).toBeTruthy();
  });

  it("ofrece orden y el filtro de clasificación declarados por el pack, y conserva la etapa al filtrar", async () => {
    responder();
    const { container } = await pintar({ filtro: ["estado_lead:nuevo", "clasificacion:fiel"], orden: "nombre" });

    const orden = screen.getByLabelText("Ordenar por") as HTMLSelectElement;
    expect(orden.value).toBe("nombre");
    expect(within(orden).getAllByRole("option").map((o) => o.textContent)).toEqual([
      "Más nuevos primero",
      "Última actividad",
      "Nombre (A–Z)",
      "Nombre (Z–A)",
    ]);
    abrirFiltrosAvanzados();
    expect((screen.getByLabelText("Clasificación") as HTMLSelectElement).value).toBe("clasificacion:fiel");
    expect((screen.getByLabelText("Etapa") as HTMLSelectElement).value).toBe("estado_lead:nuevo");
    expect(screen.queryByLabelText("Estado del lead")).toBeNull();
  });

  it("muestra los filtros activos como chips que se quitan uno a uno", async () => {
    responder();
    await pintar({ q: "ana", filtro: ["estado_lead:nuevo", "clasificacion:fiel"] });

    const chips = within(screen.getByRole("list", { name: "Filtros activos" }));
    expect(chips.getByText("Búsqueda: ana")).toBeTruthy();
    const etapa = chips.getByRole("link", { name: "Quitar el filtro Estado del lead: Nuevo" });
    expect(etapa.getAttribute("href")).toBe("/commerce/customers?q=ana&filtro=clasificacion%3Afiel");
    const clasificacion = chips.getByRole("link", { name: "Quitar el filtro Clasificación: Fiel" });
    expect(clasificacion.getAttribute("href")).toBe("/commerce/customers?q=ana&filtro=estado_lead%3Anuevo");
    expect(chips.getByRole("link", { name: "Quitar la búsqueda" }).getAttribute("href")).toBe(
      "/commerce/customers?filtro=estado_lead%3Anuevo&filtro=clasificacion%3Afiel",
    );
    expect(screen.getByRole("link", { name: "Limpiar todo" }).getAttribute("href")).toBe("/commerce/customers");
  });

  it("sin contadores del backend la etapa queda en un select sin cifras y la lista sigue funcionando", async () => {
    responder({ facetas: [] });
    await pintar();

    const etapa = screen.getByLabelText("Etapa") as HTMLSelectElement;
    expect(etapa.value).toBe("");
    expect(within(etapa).getAllByRole("option").map((o) => o.textContent)).toContain("Nuevo");
    expect(screen.getAllByRole("row").length).toBe(3);
  });
});

describe("acciones por fila", () => {
  it("el menú de la fila muestra WhatsApp y Llamar con icono y texto", async () => {
    responder();
    await pintar();

    const [, ana, beto] = screen.getAllByRole("row");
    const menuAna = within(ana).getByRole("button", { name: "Más acciones de Ana Prueba" });
    fireEvent.pointerDown(menuAna, { button: 0, pointerType: "mouse" });
    const wa = await screen.findByRole("menuitem", { name: /Escribir por WhatsApp/ });
    expect(wa.getAttribute("href")).toBe("https://wa.me/573000000000");
    expect(wa.getAttribute("target")).toBe("_blank");
    expect(wa.getAttribute("rel")).toContain("noopener");
    expect(screen.getByRole("menuitem", { name: "Llamar" }).getAttribute("href")).toBe("tel:+573000000000");
    fireEvent.keyDown(document, { key: "Escape" });

    const menuBeto = within(beto).getByRole("button", { name: "Más acciones de Beto Sin Teléfono" });
    fireEvent.pointerDown(menuBeto, { button: 0, pointerType: "mouse" });
    expect(screen.queryByRole("menuitem", { name: /Escribir por WhatsApp/ })).toBeNull();
    expect(screen.queryByRole("menuitem", { name: "Llamar" })).toBeNull();
    // La fila sigue abriendo la ficha aunque no haya teléfono.
    expect(within(beto).getByRole("link", { name: "Abrir la ficha de Beto Sin Teléfono" })).toBeTruthy();
  });

  it("Enviar plantilla solo aparece para el propietario o la plataforma", async () => {
    responder();
    await pintar();
    const ana = screen.getAllByRole("row")[1];
    fireEvent.pointerDown(within(ana).getByRole("button", { name: "Más acciones de Ana Prueba" }), {
      button: 0,
      pointerType: "mouse",
    });
    expect(await screen.findByRole("menuitem", { name: "Enviar plantilla" })).toBeTruthy();
    cleanup();

    responder({}, { ...me, role: "user", tenant: { ...me.tenant!, role: "colaborador" } } as Me);
    await pintar();
    const anaSinPermiso = screen.getAllByRole("row")[1];
    fireEvent.pointerDown(within(anaSinPermiso).getByRole("button", { name: "Más acciones de Ana Prueba" }), {
      button: 0,
      pointerType: "mouse",
    });
    expect(screen.queryByRole("menuitem", { name: "Enviar plantilla" })).toBeNull();
    expect(screen.getByRole("menuitem", { name: /Escribir por WhatsApp/ })).toBeTruthy();
  });
});

describe("estados, CSV y móvil", () => {
  it("distingue «sin clientes» de «los filtros no encuentran a nadie»", async () => {
    responder({ items: [], total: 0, facetas: [{ ...FACETAS[0], total: 0, counts: {}, sin_valor: 0 }] });
    await pintar();
    expect(screen.getByText("Sin clientes todavía")).toBeTruthy();
    expect(screen.getByText("Cuando Ventas atienda al primer cliente aparecerá aquí.")).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Limpiar filtros" })).toBeNull();
    cleanup();

    responder({ items: [], total: 0 });
    await pintar({ filtro: "estado_lead:perdido" });
    expect(screen.getByText("Ningún cliente coincide")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Limpiar filtros" }).getAttribute("href")).toBe("/commerce/customers");
  });

  it("un error de la API explica qué pasó y ofrece reintentar", async () => {
    respuestas["/admin/me"] = me;
    await pintar({ q: "ana" });
    expect(screen.getByRole("alert").textContent).toContain("No se pudieron cargar los clientes");
    expect(screen.getByRole("link", { name: "Reintentar" }).getAttribute("href")).toBe("/commerce/customers?q=ana");
  });

  it("el CSV lleva el agente y los filtros, y avisa cuando pasa de 5000 clientes", async () => {
    responder({ total: 7320 });
    await pintar({ q: "ana", filtro: "estado_lead:nuevo" });

    const csv = screen.getByRole("link", { name: "Exportar CSV" });
    const url = new URL(csv.getAttribute("href")!, "http://local");
    expect(url.pathname).toBe("/api/leads/export");
    expect(url.searchParams.get("agente")).toBe("ventas");
    expect(url.searchParams.get("q")).toBe("ana");
    expect(url.searchParams.getAll("filtro")).toEqual(["estado_lead:nuevo"]);
    expect(screen.getByRole("status").textContent).toMatch(/5\.000 clientes más recientes de 7\.320/);
    cleanup();

    responder({ total: 120 });
    await pintar();
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("en móvil cada cliente es una tarjeta con etapa, actividad y sus acciones", async () => {
    responder();
    await pintar();

    const tarjetas = within(screen.getByRole("list", { name: "Clientes de Ventas" })).getAllByRole("listitem");
    expect(tarjetas.length).toBe(2);
    const ana = within(tarjetas[0]);
    expect(ana.getByRole("link", { name: "Ana Prueba" })).toBeTruthy();
    expect(ana.getByText("Calificado")).toBeTruthy();
    expect(ana.getByText("Última actividad: Hace 3 min")).toBeTruthy();
    expect(ana.getByRole("button", { name: "Más acciones de Ana Prueba" })).toBeTruthy();
    // El ojo de la ficha se retiró: en la tabla se abre desde la fila.
    expect(ana.queryByRole("link", { name: "Ver la ficha de Ana Prueba" })).toBeNull();
    expect(ana.getByRole("link", { name: "Ana Prueba" }).className).toContain("min-h-11");
    expect(within(tarjetas[1]).getByText("Sin lead de venta")).toBeTruthy();
  });

  it("Agenda no cambia: sin pestañas, orden, chips ni acciones nuevas", async () => {
    respuestas["/admin/leads"] = { ...leads, filters: FILTROS, agents: AGENTES, items: [ANA], total: 1 };
    await pintar({ q: "ana", filtro: "estado_lead:nuevo", orden: "nombre" }, null);

    const pedida = new URL(llamadas[0], "http://local");
    expect([...pedida.searchParams.keys()].sort()).toEqual(["agente", "q"]);
    expect(llamadas.some((l) => l.startsWith("/admin/me"))).toBe(false);
    expect(screen.queryByRole("navigation", { name: /Clientes por/ })).toBeNull();
    expect(screen.queryByLabelText("Ordenar por")).toBeNull();
    expect(screen.queryByRole("list", { name: "Filtros activos" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Exportar CSV" })).toBeNull();
    expect(screen.queryByRole("link", { name: /WhatsApp/ })).toBeNull();
    expect(screen.getAllByRole("columnheader").map((c) => c.textContent)).not.toContain("Última actividad");
  });
});

describe("cambio de etapa (HU-CRM-19)", () => {
  const CAMBIABLE = { ...OPERABLE, pluginDeEtapa: "leads" };

  it("el propietario cambia la etapa desde la fila; quien no tiene lead sigue sin menú", async () => {
    responder();
    await pintar({}, CAMBIABLE);
    const [, ana, beto] = screen.getAllByRole("row");
    expect(within(ana).getByRole("button", { name: "Etapa: Calificado. Cambiar la etapa de Ana Prueba" })).toBeTruthy();
    expect(within(beto).queryByRole("button", { name: /Cambiar la etapa/ })).toBeNull();
    expect(within(beto).getByText("Sin lead de venta")).toBeTruthy();
  });

  it("un colaborador sin escritura en Clientes ve la etapa pero no puede cambiarla", async () => {
    responder({}, {
      ...me,
      role: "user",
      tenant: { ...me.tenant!, role: "colaborador" },
      permissions: { ...me.permissions, leads: "read" },
    } as Me);
    await pintar({}, CAMBIABLE);
    expect(screen.queryByRole("button", { name: /Cambiar la etapa/ })).toBeNull();
    expect(within(screen.getAllByRole("row")[1]).getByText("Calificado")).toBeTruthy();
  });

  it("sin plugin de etapa declarado la etapa es solo lectura", async () => {
    responder();
    await pintar({}, OPERABLE);
    expect(screen.queryByRole("button", { name: /Cambiar la etapa/ })).toBeNull();
  });
});

describe("motivo de pérdida y valor estimado (HU-CRM-23)", () => {
  const MOTIVOS = [
    { value: "precio", label: "Precio" },
    { value: "sin_respuesta", label: "Sin respuesta" },
    { value: "sin_motivo", label: "Sin motivo registrado" },
  ];
  const TRAMOS = [
    { value: "hasta_100000", label: "Hasta $100.000" },
    { value: "sin_valor", label: "Sin valor" },
  ];
  const CON_VALOR = {
    ...OPERABLE,
    pluginDeEtapa: "leads",
    filtros: ["clasificacion", "motivo_perdida", "valor"],
    motivoDePerdida: "motivo_perdida",
    valor: "valor",
  };
  const FILTROS_DE_VENTAS: LeadsResponse["filters"] = [
    ...FILTROS,
    { key: "motivo_perdida", label: "Motivo de pérdida", options: MOTIVOS },
    { key: "valor", label: "Valor estimado", options: TRAMOS },
  ];

  it("ofrece los órdenes por valor y los filtros de motivo y valor cuando el pack los declara", async () => {
    responder({ filters: FILTROS_DE_VENTAS });
    await pintar({ orden: "valor_desc" }, CON_VALOR);

    const orden = screen.getByLabelText("Ordenar por") as HTMLSelectElement;
    expect(orden.value).toBe("valor_desc");
    expect(within(orden).getAllByRole("option").map((o) => o.textContent)).toEqual([
      "Más nuevos primero",
      "Última actividad",
      "Nombre (A–Z)",
      "Nombre (Z–A)",
      "Valor estimado (mayor primero)",
      "Valor estimado (menor primero)",
    ]);
    abrirFiltrosAvanzados();
    expect(screen.getByLabelText("Motivo de pérdida")).toBeTruthy();
    expect(screen.getByLabelText("Valor del lead")).toBeTruthy();
  });

  it("sin el filtro de valor del backend no ofrece órdenes por valor (backend viejo)", async () => {
    responder();
    await pintar({}, CON_VALOR);
    const orden = screen.getByLabelText("Ordenar por") as HTMLSelectElement;
    expect(within(orden).getAllByRole("option")).toHaveLength(4);
  });

  it("muestra el valor estimado en pesos y «—» si el lead no tiene", async () => {
    responder({
      filters: FILTROS_DE_VENTAS,
      agents: [
        AGENTES[0],
        AGENTES[1],
        { ...AGENTES[2], columns: [...AGENTES[2].columns, { key: "valor_estimado", label: "Valor estimado" }] },
      ],
      items: [
        { ...ANA, extras: { ...ANA.extras, valor_estimado: 250000 } },
        { ...SIN_TELEFONO, extras: { ...SIN_TELEFONO.extras, valor_estimado: null } },
      ],
    });
    await pintar({}, CON_VALOR);
    const [, ana, beto] = screen.getAllByRole("row");
    expect(within(ana).getByText(/250\.000/)).toBeTruthy();
    expect(within(beto).queryByText(/\$/)).toBeNull();
  });
});

describe("Clientes · una sola sección", () => {
  it("la vista global muestra con datos/sin datos, tipo, módulos, interruptor y la ficha encima", async () => {
    const conDatos: LeadsResponse["filters"] = [
      ...FILTROS,
      { key: "lead_datos", label: "Datos del lead", options: [{ value: "con", label: "Con datos" }, { value: "sin", label: "Sin datos" }] },
    ];
    const facetas: NonNullable<LeadsResponse["facetas"]> = [
      ...FACETAS,
      { key: "lead_datos", counts: { con: 1, sin: 1 }, sin_valor: 0, total: 2 },
    ];
    const conexiones = [
      { id: "c-1", label: "WhatsApp Ventas", channel: "whatsapp" },
      { id: "c-2", label: "Instagram Principal", channel: "instagram" },
    ];
    const ANA_VIP = {
      ...ANA,
      perfil: { ...ANA.perfil, clasificacion: "vip", clasificacion_label: "VIP" },
      extras: { ...ANA.extras, origen: "WhatsApp" },
      conexiones: [conexiones[0]],
    };
    respuestas["/admin/leads"] = {
      ...leads,
      filters: conDatos,
      facetas,
      agents: AGENTES,
      items: [ANA_VIP, SIN_TELEFONO],
      total: 2,
    };
    respuestas["/admin/conversations/connections"] = conexiones;

    const arbol = await resolverServidor(
      await ClientesDeModulo({
        basePath: "/leads",
        titulo: "Clientes",
        descripcion: "Descripción",
        sp: {},
        vacioDescripcion: "Vacío",
        operable: { etapa: "estado_lead", pluginDeEtapa: "leads", conDatos: "lead_datos" },
        directorio: true,
        columnasDe: "leads",
        sesion: me,
        headerActions: <button type="button">Acción extra</button>,
        ficha: <div>Ficha de prueba</div>,
      }),
    );
    render(<FeedbackProviders>{arbol}</FeedbackProviders>);

    expect(screen.getByRole("button", { name: "Acción extra" })).toBeTruthy();
    abrirFiltrosAvanzados();
    const datos = screen.getByLabelText("Datos del lead") as HTMLSelectElement;
    expect(within(datos).getByRole("option", { name: "Con datos (1)" })).toBeTruthy();
    expect(within(datos).getByRole("option", { name: "Sin datos (1)" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Cerrar" }));

    const cabeceras = screen.getAllByRole("columnheader").map((c) => c.textContent);
    expect(cabeceras).toEqual(expect.arrayContaining(["Cliente", "Origen", "También en", "Agente"]));
    expect(cabeceras).not.toEqual(expect.arrayContaining(["Tipo", "Conexión"]));
    const [, fila] = screen.getAllByRole("row");
    expect(within(fila).getByRole("img", { name: "Con datos en Ventas" })).toBeTruthy();
    expect(within(fila).getAllByText("WhatsApp").length).toBeGreaterThan(0);
    expect(within(fila).getByText("WhatsApp Ventas")).toBeTruthy();
    expect(within(fila).getByRole("switch", { name: "Pausar el agente para Ana Prueba" })).toBeTruthy();
    expect(screen.getByText("Ficha de prueba")).toBeTruthy();
  });
});
