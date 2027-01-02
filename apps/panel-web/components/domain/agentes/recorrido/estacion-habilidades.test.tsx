// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

import { EditorDeAgente } from "@/components/domain/agentes/recorrido/editor-de-agente";
import { FeedbackProviders } from "@/components/ui/providers";
import type { AgentDetail, LlmModelCatalog, Superpower } from "@/lib/api/types";
import { formasDesde } from "@/lib/formas-de-pago";
import type { TipoDePago } from "@/lib/tipos-de-pago";
import type { HorarioDelAgente } from "@/lib/horario-del-agente";
import type { ToolsHttpDelAgente } from "@/lib/reglas-y-tools-del-agente";
import { violacionesGraves } from "@/lib/testing/axe";
import { conTextos } from "@/lib/testing/textos";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), replace: vi.fn(), push: vi.fn() }),
}));

/** Estación «Cobros» de la ruta: solo lo que el dueño decide; lo que el agente sabe hacer no se pregunta. */

const PEDIDO: Superpower = {
  id: "pack_commerce.tomar_pedido",
  version: "1.2.0",
  skill: "pack_commerce",
  title: "Tomar pedidos",
  description: "Pedidos del catálogo, para recoger o a domicilio.",
  phrases: ["quiero pedir dos hamburguesas", "me lo mandan a la casa", "quiero hacer un pedido"],
  group: "ventas",
  group_label: "Ventas",
};
const TRANSFERENCIA: Superpower = {
  ...PEDIDO,
  id: "pack_commerce.comprobar_transferencia",
  title: "Comprobar transferencias",
  description: "Recibe el comprobante y confirma el pago.",
  phrases: ["ya hice la transferencia", "te mando el comprobante", "ya transferí"],
};
const CITA: Superpower = {
  ...PEDIDO,
  id: "pack_agenda.agendar",
  skill: "pack_agenda",
  title: "Agendar citas",
  description: "Ofrece horarios disponibles y reserva.",
  phrases: ["quiero agendar una cita", "tienen espacio el jueves", "me das una cita para mañana"],
  group: "agenda",
  group_label: "Agenda",
};

const FACTURA: Superpower = {
  ...PEDIDO,
  id: "pack_invoicing.facturacion",
  skill: "pack_invoicing",
  title: "Factura electrónica",
  description: "Pide los datos y envía la factura.",
};
const DATOS_CLIENTE = {
  personalizada: true,
  metodos_entrega: null,
  herramientas_del_agente: true,
  acciones: [],
} as unknown as Parameters<typeof EditorDeAgente>[0]["datosCliente"];

const BASE = {
  contract: "agentspec/3",
  description: "Ventas",
  persona: { inheritConnectionVoice: true, maxLength: 500, forbiddenPhrases: [] },
  model: { primary: "deepseek-flash", temperature: 0.3, fallback: "gpt-4o-mini" },
  procedures: [
    { id: PEDIDO.id, version: "^1.0" },
    { id: TRANSFERENCIA.id, version: "^1.0" },
  ],
  memory: { shortTermTurns: 30, readScopes: ["customer", "connection", "tenant"], writeNamespaces: [] },
  tools: [{ tool: "crear_pedido", enabled: true }],
};

const agente = {
  id: "11111111-1111-4111-8111-111111111111",
  key: "ventas",
  kind: "specialist",
  contract: "agentspec/3",
  name: "Laura",
  description: "",
  status: "active",
  latest_version: null,
  created_at: "2026-10-18T00:00:00Z",
  draft: { content: BASE, lock_version: 1, base_version_id: null, updated_at: "2026-10-18T00:00:00Z" },
  versions: [],
} as unknown as AgentDetail;

const modelos = { items: [], min_phrases: 3, business_model: "deepseek-flash" } as unknown as LlmModelCatalog;

const tipo = (id: string, kind: TipoDePago["kind"], nombre: string, extra: Partial<TipoDePago> = {}): TipoDePago => ({
  id,
  kind,
  nombre,
  enabled: true,
  is_default: false,
  position: 0,
  instructions: "",
  config: {},
  tiene_qr: false,
  ...extra,
});
/** Los tipos del negocio (ADR-0220): contra entrega y una cuenta de transferencia; sin Wompi conectado. */
const TIPOS = [
  tipo("t-ce", "contra_entrega", "Efectivo contra entrega"),
  tipo("t-tr", "transferencia", "Bancolombia", { config: { entity: "Banco", accountNumber: "123", proof_required: true } }),
];
const CON_WOMPI = [...TIPOS, tipo("t-l1", "pago_en_linea", "Wompi", { is_default: true, config: { cuenta_id: "c1" } })];
/** El agente ofrece solo contra entrega. */
const FORMAS = conTextos(() => formasDesde(TIPOS, ["t-ce"]));

const HORARIO_DEL_NEGOCIO: HorarioDelAgente = {
  schedule: null,
  business_hours: {
    tz: "America/Bogota",
    ranges: [1, 2, 3, 4, 5].map((day) => ({ day, from: "08:00", to: "18:00" })),
  },
  source: "negocio",
  lock_version: 1,
};

const TOOLS_HTTP = { tools: [], secrets: [], omitted: [], lock_version: 1 } as unknown as ToolsHttpDelAgente;

const fetchMock = vi.fn();
/** Hay con qué cargar datos (CSV): la estación «Datos para probar» se queda. */
const conCarga = (url: string) =>
  String(url).endsWith("/import-data")
    ? new Response(JSON.stringify({ disponible: true, plantilla: { id: "productos", titulo: "Productos", ayuda: "", columna_clave: "sku", columnas: [], importa_fotos: false } }), { status: 200 })
    : null;
beforeEach(() => {
  fetchMock.mockReset();
  fetchMock.mockImplementation(async (url: string) => {
    if (String(url).endsWith("/payment-types")) {
      return new Response(JSON.stringify({ personalizada: true, items: TIPOS }), { status: 200 });
    }
    return conCarga(url) ?? new Response(JSON.stringify({ lockVersion: 2, content: BASE }), { status: 200 });
  });
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function abrir(props: Partial<Parameters<typeof EditorDeAgente>[0]> = {}) {
  return render(
    <FeedbackProviders>
      <EditorDeAgente
        agente={agente}
        superpoderes={[PEDIDO, TRANSFERENCIA]}
        modelos={modelos}
        destinos={[]}
        destinosError={null}
        puedeActivar
        modo="crear"
        pasoInicial="habilidades"
        formasDePago={FORMAS}
        horarioDelAgente={HORARIO_DEL_NEGOCIO}
        toolsHttpDelAgente={TOOLS_HTTP}
        negocio={{ nombre: "La Espiga", voz: null, resumenDeVoz: null, horario: "lun a vie, 8:00–18:00", motivos: null }}
        {...props}
      />
    </FeedbackProviders>,
  );
}

const continuar = () => fireEvent.click(screen.getByRole("button", { name: "Continuar" }));
const seguir = () => fireEvent.click(screen.getByRole("button", { name: /Guardar y seguir: Datos del cliente/ }));
const borradorGuardado = () => {
  const llamada = fetchMock.mock.calls.find(([u]) => String(u) === `/api/agent-editor/${agente.id}/draft`);
  return llamada && JSON.parse(llamada[1].body).content.procedures;
};
const listo = () => fireEvent.click(screen.getByRole("button", { name: "Listo" }));
const titulosDe = (nivel: number) => screen.getAllByRole("heading", { level: nivel }).map((h) => h.textContent);

describe("Estación 2 · Cobros", () => {
  it("en Ventas solo pregunta cómo te pagan: ni superpoderes, ni frases, ni acciones", () => {
    abrir();
    expect(screen.getByRole("heading", { level: 1, name: "¿Cómo cobra Laura?" })).toBeTruthy();
    expect(screen.getByText("Una pregunta. Lo demás ya lo sabe hacer.")).toBeTruthy();
    expect(titulosDe(2)).toEqual(["¿Cómo te pagan tus clientes?"]);
    expect(screen.queryByText("Tomar pedidos")).toBeNull();
    expect(screen.queryByText("Comprobar transferencias")).toBeNull();
    expect(screen.queryByText("Opciones avanzadas")).toBeNull();
    expect(screen.queryByLabelText("Tus frases")).toBeNull();
    expect(screen.queryAllByRole("switch")).toHaveLength(0);
    expect(screen.getByText("Necesita Wompi")).toBeTruthy();
    // HU-UX-34: abre el panel lateral de pagos, no sale de la pantalla.
    expect(screen.getByRole("button", { name: "Conectar Wompi" })).toBeTruthy();
    const boton = () => screen.getByRole("button", { name: /Guardar y seguir: Datos del cliente/ }) as HTMLButtonElement;
    // Una sola pregunta, ya respondida con lo que trae: sin «Pregunta 1 de 1» ni «Listo», se sigue con el botón del pie.
    expect(screen.queryByText(/^Pregunta \d/)).toBeNull();
    expect(screen.queryByRole("button", { name: "Listo" })).toBeNull();
    expect(boton().disabled).toBe(false);
  });

  it("al seguir, el borrador lleva los superpoderes de lo elegido, sin que el dueño los vea", async () => {
    abrir({ agente: { ...agente, draft: { ...agente.draft, content: { ...BASE, procedures: [] } } } as unknown as AgentDetail });
    fireEvent.click(screen.getByRole("checkbox", { name: /Transferencia/ }));
    seguir();
    await waitFor(() => expect(screen.getAllByText("Paso 3 de 5 · Datos del cliente").length).toBeGreaterThan(0));
    const urls = fetchMock.mock.calls.map(([u]) => String(u));
    const formas = fetchMock.mock.calls.find(([u]) => String(u) === `/api/pack/commerce/agents/${agente.id}/payment-types`);
    // Contra entrega + la transferencia del negocio es lo de por defecto: se quita la selección propia (DELETE).
    expect(formas?.[1].method).toBe("DELETE");
    expect(urls.findIndex((u) => u.endsWith("/payment-types"))).toBeLessThan(urls.findIndex((u) => u.endsWith("/draft")));
    expect(urls.some((u) => u.includes("declarative-tools"))).toBe(false);
    expect(borradorGuardado().map((p: { id: string }) => p.id)).toEqual([PEDIDO.id, TRANSFERENCIA.id]);
  });

  it("sin transferencia, su superpoder queda apagado; las formas sin cambios no se vuelven a guardar", async () => {
    abrir();
    seguir();
    await waitFor(() => expect(screen.getAllByText("Paso 3 de 5 · Datos del cliente").length).toBeGreaterThan(0));
    expect(fetchMock.mock.calls.some(([u]) => String(u).endsWith("/payment-types"))).toBe(false);
    expect(borradorGuardado().map((p: { id: string }) => p.id)).toEqual([PEDIDO.id]);
  });

  it("lo optativo se pregunta aparte y se puede seguir sin marcarlo", async () => {
    abrir({ superpoderes: [PEDIDO, TRANSFERENCIA, FACTURA] });
    expect(titulosDe(2)).toEqual(["¿Cómo te pagan tus clientes?", "¿Qué más quieres que haga Laura?, pregunta 2 de 2, pendiente"]);
    continuar();
    const factura = screen.getByRole("checkbox", { name: /Factura electrónica/ }) as HTMLInputElement;
    expect(factura.checked).toBe(false);
    expect(screen.queryByRole("checkbox", { name: /Tomar pedidos/ })).toBeNull();
    fireEvent.click(factura);
    listo();
    seguir();
    await waitFor(() => expect(borradorGuardado()).toBeTruthy());
    expect(borradorGuardado().map((p: { id: string }) => p.id)).toEqual([PEDIDO.id, FACTURA.id]);
  });

  it("un agente sin nada que decidir aquí (Agenda) empieza en Datos del cliente", () => {
    abrir({ agente: { ...agente, key: "agenda", name: "Tomás" }, superpoderes: [CITA], formasDePago: null });
    expect(screen.getByRole("heading", { level: 1, name: "¿Qué datos pide Tomás?" })).toBeTruthy();
    expect(screen.getAllByText("Paso 2 de 3 · Datos del cliente").length).toBeGreaterThan(0);
    expect(screen.queryByText("Cobros")).toBeNull();
  });

  it("si tampoco pide datos y solo queda «Lo hago después», va directo a Revisar y publicar", async () => {
    abrir({
      agente: { ...agente, key: "personal", name: "Alma" },
      superpoderes: [],
      formasDePago: null,
      datosCliente: DATOS_CLIENTE,
    });
    expect(screen.getAllByText("Paso 2 de 2 · Revisar y publicar").length).toBeGreaterThan(0);
    expect((screen.getByRole("button", { name: /Atrás/ }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("si las formas de pago de Ventas no cargan, la estación lo dice y deja seguir", () => {
    abrir({ formasDePago: null, errorDeFormasDePago: true });
    expect(screen.getByRole("alert").textContent).toContain("No pudimos cargar tus formas de pago");
    expect((screen.getByRole("button", { name: /Guardar y seguir: Datos del cliente/ }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("si falla el guardado de las formas de pago, no sigue y reabre esa pregunta con el error", async () => {
    fetchMock.mockImplementation(async (url: string) =>
      String(url).endsWith("/payment-types")
        ? new Response(JSON.stringify({ error: { message: "No pudimos guardar las formas de pago." } }), { status: 422 })
        : conCarga(url) ?? new Response(JSON.stringify({ lockVersion: 2, content: BASE }), { status: 200 }),
    );
    abrir({ formasDePago: formasDesde(CON_WOMPI, ["t-ce"]) });
    fireEvent.click(screen.getByRole("checkbox", { name: /Pago en línea/ }));
    fireEvent.click(screen.getByRole("button", { name: /Guardar y seguir: Datos del cliente/ }));
    await waitFor(() => expect(screen.getByRole("checkbox", { name: /Pago en línea/ })).toBeTruthy());
    expect(screen.getAllByText("No pudimos guardar las formas de pago.").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Paso 2 de 5 · Cobros").length).toBeGreaterThan(0);
    expect(fetchMock.mock.calls.some(([u]) => String(u).endsWith("/draft"))).toBe(false);
  });

  it("«Conectar Wompi» abre el panel de pagos y, al cerrarlo, la tarjeta «Pago en línea» ya se puede elegir sin recargar", async () => {
    fetchMock.mockImplementation(async (url: string) => {
      if (String(url).startsWith("/api/business-settings/pagos")) {
        return new Response(
          JSON.stringify({
            tipos: { items: CON_WOMPI, kinds: [], uso: { usados: 3, limite: 10 } },
            cuentas: [],
            seleccion: { personalizada: false, items: TIPOS.filter((t) => t.id === "t-ce") },
            puedeEditar: true,
            puedeSubirQr: false,
          }),
          { status: 200 },
        );
      }
      return new Response(JSON.stringify({ lockVersion: 2, content: BASE }), { status: 200 });
    });
    abrir();
    const enLinea = () => screen.getByRole("checkbox", { name: /Pago en línea/ }) as HTMLInputElement;
    expect(enLinea().disabled).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Conectar Wompi" }));
    const panel = await screen.findByRole("dialog", { name: "Pagos" });
    expect(String(fetchMock.mock.calls.find(([u]) => String(u).startsWith("/api/business-settings/pagos"))?.[0])).toContain(`agente=${agente.id}`);
    fireEvent.keyDown(panel, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await waitFor(() => expect(enLinea().disabled).toBe(false));
    expect(screen.queryByText("Necesita Wompi")).toBeNull();
    // Con Wompi conectado el aviso y su botón ya no están.
    expect(screen.queryByRole("button", { name: "Conectar Wompi" })).toBeNull();
  });

  it("en la bienvenida es la misma estación y, al volver a ella, llega con todo respondido", async () => {
    const bienvenida = {
      pasosDelNegocio: [{ id: "negocio-negocio", titulo: "Tu negocio" }],
      volverA: vi.fn(),
      avanzar: vi.fn(),
      seguirDespues: () => null,
      prepararPrueba: vi.fn(async () => null),
      conexionDePrueba: null,
      onRespuesta: vi.fn(),
      probado: false,
      terminar: vi.fn(async () => {}),
      terminando: false,
    };
    abrir({ modo: "bienvenida", bienvenida });
    expect(screen.getByRole("heading", { level: 2, name: "¿Cómo te pagan tus clientes?" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Conectar Wompi" })).toBeNull();
    expect(screen.getByRole("button", { name: "Conectar Wompi" })).toBeTruthy();
    seguir();
    await waitFor(() => expect(bienvenida.avanzar).toHaveBeenCalledWith(3));
    fireEvent.click(screen.getByRole("button", { name: /Atrás/ }));
    expect(screen.getAllByText("Paso 2 de 5 · Cobros").length).toBeGreaterThan(0);
    expect((screen.getByRole("checkbox", { name: /Contra entrega/ }) as HTMLInputElement).checked).toBe(true);
  });

  it("sin violaciones graves de axe en cada pregunta", async () => {
    const { container } = abrir({ superpoderes: [PEDIDO, TRANSFERENCIA, FACTURA] });
    expect(await violacionesGraves(container)).toEqual([]);
    continuar();
    expect(await violacionesGraves(container)).toEqual([]);
  });

  it("Personalizar sigue con su página de Habilidades completa, con las tools HTTP", () => {
    abrir({ modo: "editar" });
    expect(screen.getByRole("heading", { level: 3, name: "Tools HTTP" })).toBeTruthy();
    expect(screen.getByRole("heading", { level: 3, name: "Formas de pago" })).toBeTruthy();
    expect(screen.queryByText("¿Cómo te pagan tus clientes?")).toBeNull();
  });
});

describe("el horario en «Revisar y publicar»", () => {
  it("«Opciones avanzadas» muestra el horario del negocio, solo para leer, con «Cambiar» a Personalizar › Horario y reglas", () => {
    abrir({ pasoInicial: "probar" });
    const horario = screen.getByText(/^Atiende en el horario del negocio:/);
    expect(horario.textContent).toContain("8:00");
    // El horario del negocio se cambia en un panel lateral (HU-UX-34).
    const cambiar = screen.getByRole("button", { name: "Cambiar el horario del negocio" });
    expect(cambiar.textContent).toBe("Cambiar");
    cleanup();
    abrir({
      pasoInicial: "probar",
      horarioDelAgente: {
        ...HORARIO_DEL_NEGOCIO,
        source: "agente",
        schedule: { tz: "America/Bogota", ranges: [{ day: 6, from: "09:00", to: "13:00" }] },
      },
    });
    expect(screen.getByText(/^Atiende en su propio horario:/).textContent).toContain("9:00");
    // El horario propio del agente sigue en Personalizar › Horario y reglas.
    expect(screen.getByRole("link", { name: "Cambiar el horario en Personalizar" }).getAttribute("href")).toBe(
      `/agents/${agente.id}/customize?paso=reglas`,
    );
    cleanup();
    // Sin respuesta de la API, el horario del negocio de Configuración.
    abrir({ pasoInicial: "probar", horarioDelAgente: null });
    expect(screen.getByText(/^Atiende en el horario del negocio: lun a vie, 8:00–18:00/)).toBeTruthy();
  });
});
