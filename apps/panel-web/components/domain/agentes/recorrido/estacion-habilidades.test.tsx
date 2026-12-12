// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";

import { EditorDeAgente } from "@/components/domain/agentes/recorrido/editor-de-agente";
import { FeedbackProviders } from "@/components/ui/providers";
import type { AgentDetail, LlmModelCatalog, Superpower } from "@/lib/api/types";
import { formasDesde } from "@/lib/formas-de-pago";
import type { TipoDePago } from "@/lib/tipos-de-pago";
import type { HorarioDelAgente } from "@/lib/horario-del-agente";
import type { ToolsHttpDelAgente } from "@/lib/reglas-y-tools-del-agente";
import { violacionesGraves } from "@/lib/testing/axe";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), replace: vi.fn(), push: vi.fn() }),
}));

/** HU-UX-28: estación 2 · Habilidades de la ruta, una pregunta a la vez. */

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
const FORMAS = formasDesde(TIPOS, ["t-ce"]);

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
beforeEach(() => {
  fetchMock.mockReset();
  fetchMock.mockImplementation(async (url: string) => {
    if (String(url).endsWith("/payment-types")) {
      return new Response(JSON.stringify({ personalizada: true, items: TIPOS }), { status: 200 });
    }
    return new Response(JSON.stringify({ lockVersion: 2, content: BASE }), { status: 200 });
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
const listo = () => fireEvent.click(screen.getByRole("button", { name: "Listo" }));
const titulosDe = (nivel: number) => screen.getAllByRole("heading", { level: nivel }).map((h) => h.textContent);

describe("Estación 2 · Habilidades una pregunta a la vez (HU-UX-28)", () => {
  it("con Comercio pregunta qué hará y cómo te pagan; las frases y lo técnico van en «Opciones avanzadas» (HU-UX-34)", () => {
    abrir();
    expect(screen.getByRole("heading", { level: 1, name: "¿Qué sabe hacer Laura?" })).toBeTruthy();
    expect(screen.getByText("Dos preguntas. Lo técnico queda para después.")).toBeTruthy();
    expect(titulosDe(2)).toEqual([
      "¿Qué hará Laura por tus clientes?",
      "¿Cómo te pagan tus clientes?, pregunta 2 de 2, pendiente",
    ]);
    expect(screen.getByText("Pregunta 1 de 2")).toBeTruthy();
    // Los superpoderes recomendados llegan encendidos, como casillas.
    const pedido = screen.getByRole("checkbox", { name: /Tomar pedidos/ }) as HTMLInputElement;
    expect(pedido.checked).toBe(true);
    expect(screen.getByText("Faltan 2 preguntas")).toBeTruthy();
    // Sin avisos por superpoder ni «Para que funcione del todo».
    expect(screen.queryByText(/^Falta:/)).toBeNull();
    expect(screen.queryByText("Para que funcione del todo")).toBeNull();
    expect((screen.getByRole("button", { name: /Guardar y seguir: Datos del cliente/ }) as HTMLButtonElement).disabled).toBe(true);
    // Tools HTTP fuera del onboarding (decisión del dueño, 2026-11-26); acciones solo en «Opciones avanzadas».
    expect(screen.queryByText(/Tools HTTP/)).toBeNull();
    expect(screen.queryByRole("heading", { name: "Formas de pago" })).toBeNull();
    const avanzadas = screen.getByText("Opciones avanzadas").closest("details") as HTMLDetailsElement;
    expect(avanzadas.open).toBe(false);
    expect(within(avanzadas).getByText("Frases, acciones, límites por acción y horario.")).toBeTruthy();
    avanzadas.open = true;
    expect(within(avanzadas).getByRole("heading", { name: "Acciones y límites por acción" })).toBeTruthy();
    expect(within(avanzadas).getAllByRole("switch").length).toBeGreaterThan(0);
    // Una tarjeta de frases por superpoder encendido, con las sugeridas y las propias, y sin insignia si no faltan.
    expect(within(avanzadas).getByRole("heading", { level: 3, name: "¿Así te escriben tus clientes?" })).toBeTruthy();
    expect(within(avanzadas).getByRole("heading", { level: 3, name: "Tomar pedidos" })).toBeTruthy();
    expect(within(avanzadas).getByRole("list", { name: "Frases sugeridas de Tomar pedidos" })).toBeTruthy();
    expect(within(avanzadas).getAllByLabelText("Tus frases")).toHaveLength(2);
    expect(within(avanzadas).queryByText(/frases \(mínimo/)).toBeNull();

    continuar();
    expect(screen.getByText("Pregunta 2 de 2")).toBeTruthy();
    const enLinea = screen.getByRole("checkbox", { name: /Pago en línea/ });
    expect(enLinea.getAttribute("aria-describedby")).toBeTruthy();
    expect(screen.getByText("Necesita Wompi")).toBeTruthy();
    // HU-UX-34: abre el panel lateral de pagos, no sale de la pantalla.
    expect(screen.getByRole("button", { name: "Conectar Wompi" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Conectar Wompi" })).toBeNull();
    listo();
    expect(screen.queryByText(/Faltan/)).toBeNull();
    expect((screen.getByRole("button", { name: /Guardar y seguir: Datos del cliente/ }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("sin Comercio (Agenda) es una pregunta y las frases, en avanzadas, dicen «¿Así te piden una cita?»", () => {
    abrir({
      agente: { ...agente, key: "agenda", name: "Tomás", draft: { ...agente.draft, content: { ...BASE, procedures: [{ id: CITA.id, version: "^1.0" }] } } },
      superpoderes: [CITA],
      formasDePago: null,
    });
    expect(screen.getByText("Una pregunta. Lo técnico queda para después.")).toBeTruthy();
    expect(titulosDe(2)).toEqual(["¿Qué hará Tomás por tus clientes?"]);
    expect(screen.getByRole("heading", { level: 3, name: "¿Así te piden una cita?" })).toBeTruthy();
    expect(screen.queryByText("¿Cómo te pagan tus clientes?")).toBeNull();
  });

  it("sin Comercio «Guardar y seguir» pasa a Datos del cliente y no toca payment-types", async () => {
    abrir({
      agente: { ...agente, key: "agenda", name: "Tomás", draft: { ...agente.draft, content: { ...BASE, procedures: [{ id: CITA.id, version: "^1.0" }] } } },
      superpoderes: [CITA],
      formasDePago: null,
    });
    listo();
    const seguir = screen.getByRole("button", { name: /Guardar y seguir: Datos del cliente/ }) as HTMLButtonElement;
    expect(seguir.disabled).toBe(false);
    fireEvent.click(seguir);
    // Sin Comercio no hay formas de pago: el `null` de `guardarFormas` no puede frenar la estación.
    await waitFor(() =>
      expect(screen.getByRole("heading", { level: 1, name: "¿Qué datos pide Tomás?" })).toBeTruthy(),
    );
    expect(fetchMock.mock.calls.some(([url]) => String(url).endsWith("/payment-types"))).toBe(false);
  });

  it("«Cambiar» reabre la pregunta con lo elegido y las demás quedan como estaban", () => {
    abrir();
    fireEvent.click(screen.getByRole("checkbox", { name: /Comprobar transferencias/ }));
    continuar();
    fireEvent.click(screen.getByRole("checkbox", { name: /Transferencia/ }));
    listo();
    expect(screen.getByText("Tomar pedidos", { selector: "p" })).toBeTruthy();
    expect(screen.getByText("Contra entrega · Transferencia")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Cambiar: ¿Qué hará Laura por tus clientes?" }));
    expect(screen.getByText("Pregunta 1 de 2")).toBeTruthy();
    expect((screen.getByRole("checkbox", { name: /Comprobar transferencias/ }) as HTMLInputElement).checked).toBe(false);
    expect(document.activeElement?.textContent).toBe("¿Qué hará Laura por tus clientes?");
    // Al seguir, la de pagos se abre con lo que ya había elegido.
    continuar();
    expect((screen.getByRole("checkbox", { name: /Transferencia/ }) as HTMLInputElement).checked).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Cambiar: ¿Qué hará Laura por tus clientes?" }));
    // «Usar lo recomendado» vuelve a encender lo que trajo el agente y a las formas guardadas.
    expect(screen.getByText(/2 cambios/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Usar lo recomendado/ }));
    expect((screen.getByRole("checkbox", { name: /Comprobar transferencias/ }) as HTMLInputElement).checked).toBe(true);
    expect(screen.queryByRole("button", { name: /Usar lo recomendado/ })).toBeNull();
  });

  it("al seguir guarda las formas de pago y el borrador con la frase propia, sin tocar las tools HTTP", async () => {
    abrir();
    continuar();
    fireEvent.click(screen.getByRole("checkbox", { name: /Transferencia/ }));
    const [caja] = screen.getAllByLabelText("Tus frases");
    fireEvent.change(caja, { target: { value: "me lo traen al trabajo" } });
    fireEvent.click(screen.getAllByRole("button", { name: "Agregar frase" })[0]);
    // La frase propia aparece como prueba en el celular.
    const celular = screen.getByRole("region", { name: "Vista previa del agente en el celular" });
    expect(within(celular).getByRole("button", { name: "me lo traen al trabajo" })).toBeTruthy();
    listo();
    fireEvent.click(screen.getByRole("button", { name: /Guardar y seguir: Datos del cliente/ }));
    await waitFor(() => expect(screen.getAllByText("Paso 3 de 5 · Datos del cliente").length).toBeGreaterThan(0));

    const urls = fetchMock.mock.calls.map(([u]) => String(u));
    expect(urls.some((u) => u.includes("declarative-tools"))).toBe(false);
    const formas = fetchMock.mock.calls.find(([u]) => String(u) === `/api/pack/commerce/agents/${agente.id}/payment-types`);
    // Contra entrega + la transferencia del negocio es lo de por defecto: se quita la selección propia (DELETE).
    expect(formas?.[1].method).toBe("DELETE");
    const borrador = fetchMock.mock.calls.find(([u]) => String(u) === `/api/agent-editor/${agente.id}/draft`);
    expect(urls.indexOf(`/api/pack/commerce/agents/${agente.id}/payment-types`)).toBeLessThan(
      urls.indexOf(`/api/agent-editor/${agente.id}/draft`),
    );
    expect(JSON.parse(borrador?.[1].body).content.procedures).toEqual([
      { id: PEDIDO.id, version: "^1.0", overrides: { examples: ["me lo traen al trabajo"] } },
      { id: TRANSFERENCIA.id, version: "^1.0" },
    ]);
  });

  it("si no cambian las formas de pago no las vuelve a guardar, y suma la frase escrita sin agregar", async () => {
    abrir();
    continuar();
    fireEvent.change(screen.getAllByLabelText("Tus frases")[1], { target: { value: "ya consigné" } });
    listo();
    fireEvent.click(screen.getByRole("button", { name: /Guardar y seguir: Datos del cliente/ }));
    await waitFor(() => expect(screen.getAllByText("Paso 3 de 5 · Datos del cliente").length).toBeGreaterThan(0));
    const urls = fetchMock.mock.calls.map(([u]) => String(u));
    expect(urls.some((u) => u.endsWith("/payment-types"))).toBe(false);
    const borrador = fetchMock.mock.calls.find(([u]) => String(u) === `/api/agent-editor/${agente.id}/draft`);
    expect(JSON.parse(borrador?.[1].body).content.procedures[1]).toEqual({
      id: TRANSFERENCIA.id,
      version: "^1.0",
      overrides: { examples: ["ya consigné"] },
    });
  });

  it("si falla el guardado de las formas de pago, no sigue y reabre esa pregunta con el error", async () => {
    fetchMock.mockImplementation(async (url: string) =>
      String(url).endsWith("/payment-types")
        ? new Response(JSON.stringify({ error: { message: "No pudimos guardar las formas de pago." } }), { status: 422 })
        : new Response(JSON.stringify({ lockVersion: 2, content: BASE }), { status: 200 }),
    );
    abrir({ formasDePago: formasDesde(CON_WOMPI, ["t-ce"]) });
    continuar();
    fireEvent.click(screen.getByRole("checkbox", { name: /Pago en línea/ }));
    listo();
    fireEvent.click(screen.getByRole("button", { name: /Guardar y seguir: Datos del cliente/ }));
    await waitFor(() => expect(screen.getByText("Pregunta 2 de 2")).toBeTruthy());
    expect(screen.getAllByText("No pudimos guardar las formas de pago.").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Paso 2 de 5 · Habilidades").length).toBeGreaterThan(0);
    expect(fetchMock.mock.calls.some(([u]) => String(u).endsWith("/draft"))).toBe(false);
  });

  it("«Conectar Wompi» abre el panel de pagos y, al cerrarlo, la tarjeta «Pago en línea» ya se puede elegir sin recargar", async () => {
    fetchMock.mockImplementation(async (url: string) => {
      if (String(url).startsWith("/api/ajustes/pagos")) {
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
    continuar();
    const enLinea = () => screen.getByRole("checkbox", { name: /Pago en línea/ }) as HTMLInputElement;
    expect(enLinea().disabled).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Conectar Wompi" }));
    const panel = await screen.findByRole("dialog", { name: "Pagos" });
    expect(String(fetchMock.mock.calls.find(([u]) => String(u).startsWith("/api/ajustes/pagos"))?.[0])).toContain(`agente=${agente.id}`);
    fireEvent.keyDown(panel, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await waitFor(() => expect(enLinea().disabled).toBe(false));
    expect(screen.queryByText("Necesita Wompi")).toBeNull();
    // Con Wompi conectado el aviso y su botón ya no están.
    expect(screen.queryByRole("button", { name: "Conectar Wompi" })).toBeNull();
  });

  it("«Opciones avanzadas» muestra el horario del negocio, solo para leer, con «Cambiar» a Personalizar › Horario y reglas", () => {
    abrir();
    const horario = screen.getByText(/^Atiende en el horario del negocio:/);
    expect(horario.textContent).toContain("8:00");
    // El horario del negocio se cambia en un panel lateral (HU-UX-34).
    const cambiar = screen.getByRole("button", { name: "Cambiar el horario del negocio" });
    expect(cambiar.textContent).toBe("Cambiar");
    cleanup();
    abrir({
      horarioDelAgente: {
        ...HORARIO_DEL_NEGOCIO,
        source: "agente",
        schedule: { tz: "America/Bogota", ranges: [{ day: 6, from: "09:00", to: "13:00" }] },
      },
    });
    expect(screen.getByText(/^Atiende en su propio horario:/).textContent).toContain("9:00");
    // El horario propio del agente sigue en Personalizar › Horario y reglas.
    expect(screen.getByRole("link", { name: "Cambiar el horario en Personalizar" }).getAttribute("href")).toBe(
      `/agentes/${agente.id}/personalizar?paso=reglas`,
    );
    cleanup();
    // Sin respuesta de la API, el horario del negocio de Configuración.
    abrir({ horarioDelAgente: null });
    expect(screen.getByText(/^Atiende en el horario del negocio: lun a vie, 8:00–18:00/)).toBeTruthy();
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
    expect(screen.getByRole("heading", { level: 2, name: "¿Qué hará Laura por tus clientes?" })).toBeTruthy();
    continuar();
    listo();
    fireEvent.click(screen.getByRole("button", { name: /Guardar y seguir: Datos del cliente/ }));
    await waitFor(() => expect(bienvenida.avanzar).toHaveBeenCalledWith(3));
    fireEvent.click(screen.getByRole("button", { name: /Atrás/ }));
    expect(screen.getAllByText("Paso 2 de 5 · Habilidades").length).toBeGreaterThan(0);
    expect(screen.queryByText(/^Pregunta \d de 2$/)).toBeNull();
    expect(screen.getByRole("button", { name: "Cambiar: ¿Cómo te pagan tus clientes?" })).toBeTruthy();
  });

  it("en la bienvenida lo que se hace después va como texto, sin enlaces que el recorrido no deja abrir", () => {
    const requisitos = [
      { skill: "pack_commerce", kind: "sin_contenido", title: "Aún no hay productos", explanation: "", section: "pack_commerce", content: "catalogo" },
    ] as unknown as Parameters<typeof EditorDeAgente>[0]["requisitos"];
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
    abrir({ modo: "bienvenida", bienvenida, requisitos });
    // HU-UX-34: lo que falta ya no se avisa en la estación 2 (va a la lista de pendientes de la 5).
    expect(screen.queryByText("Para que funcione del todo")).toBeNull();
    expect(screen.queryByRole("link", { name: "Cambiar el horario en Personalizar" })).toBeNull();
    const horario = screen.getByText(/^Atiende en el horario del negocio: .* Lo cambias después en Personalizar\.$/).textContent ?? "";
    // Sin punto doble cuando el horario termina en «p. m.».
    expect(horario).not.toContain("..");
    continuar();
    expect(screen.queryByRole("link", { name: "Conectar Wompi" })).toBeNull();
    expect(screen.getByText(/Lo haces después en Configuración › Pagos\./)).toBeTruthy();
    cleanup();
    // En Nuevo agente los ajustes abren el panel lateral.
    abrir({ requisitos });
    expect(screen.queryByText("Para que funcione del todo")).toBeNull();
    expect(screen.getByRole("button", { name: "Cambiar el horario del negocio" })).toBeTruthy();
    continuar();
    expect(screen.getByRole("button", { name: "Conectar Wompi" })).toBeTruthy();
  });

  it("sin violaciones graves de axe en cada pregunta, con «Opciones avanzadas» abierta", async () => {
    const { container } = abrir();
    expect(await violacionesGraves(container)).toEqual([]);
    continuar();
    expect(await violacionesGraves(container)).toEqual([]);
    (screen.getByText("Opciones avanzadas").closest("details") as HTMLDetailsElement).open = true;
    expect(await violacionesGraves(container)).toEqual([]);
  });

  it("Personalizar sigue con su página de Habilidades completa, con las tools HTTP", () => {
    abrir({ modo: "editar" });
    expect(screen.getByRole("heading", { level: 3, name: "Tools HTTP" })).toBeTruthy();
    expect(screen.getByRole("heading", { level: 3, name: "Formas de pago" })).toBeTruthy();
    expect(screen.queryByText("¿Qué hará Laura por tus clientes?")).toBeNull();
  });
});
