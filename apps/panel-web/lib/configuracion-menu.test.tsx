// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";

import { SettingsTabs } from "@/app/(app)/settings/_components/settings-tabs";
import { FeedbackProviders } from "@/components/ui/providers";
import type { CatalogoConfig } from "@/lib/api/types";
import { ajustes, ajustesAvanzados, ajustesMultimedia, chatWeb } from "@/lib/testing/fixtures";

// El chat web lleva una casilla de Radix, que mide su tamaño con ResizeObserver (jsdom no lo trae).
class ResizeObserverFalso {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver ??= ResizeObserverFalso as unknown as typeof ResizeObserver;

// La fila de Automatizaciones (HU-CFG-19) pide su lista al montar: aquí no es lo que se prueba y contaría como una llamada más.
vi.mock("@/components/domain/automatizaciones-del-ajuste", () => ({ AutomatizacionesDelAjuste: () => null }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), prefetch: vi.fn(), back: vi.fn() }),
  usePathname: () => "/settings",
  useSearchParams: () => new URLSearchParams(),
}));

type Opcion = CatalogoConfig["opciones"][number];
const opcion = (clave: string, grupo: Opcion["grupo"], tipo: Opcion["tipo"], etiqueta: string): Opcion => ({
  clave,
  grupo,
  tipo,
  etiqueta,
  explicacion: `Ayuda de ${etiqueta}.`,
  ejemplo: "",
  unidad: "",
  editable_por: "dueno",
  solo_lectura: false,
  almacen: "app_settings",
  ambito: "negocio",
});

const catalogo: CatalogoConfig = {
  version: "test",
  opciones: [
    opcion("assistant_name", "identidad", "texto", "Nombre del asistente"),
    opcion("currency", "identidad", "texto", "Moneda"),
    opcion("auto_escalate_after_turns", "escalamiento", "entero", "Escalar tras turnos"),
    opcion("business_hours_mode", "horario", "texto", "Modo de horario"),
    opcion("persona_warmth", "voz", "entero", "Calidez"),
    opcion("guardrail_max_retries", "calidad", "entero", "Reintentos"),
  ],
  asistente: [],
};

/** Catálogo con las claves de Identidad que el resumen de prueba no trae, y Voz de marca en Voz. */
const catalogoIdentidad: CatalogoConfig = {
  ...catalogo,
  opciones: [
    ...catalogo.opciones,
    { ...opcion("business_description", "identidad", "texto_largo", "Descripción del negocio"), ejemplo: "Panadería artesanal." },
    { ...opcion("bot_paused", "identidad", "booleano", "Pausar el asistente") },
    {
      ...opcion("language", "identidad", "elegir_una", "Idioma del negocio"),
      solo_lectura: true,
      valores: [{ valor: "es", etiqueta: "Español", nota: "" }],
    },
    {
      ...opcion("timezone", "identidad", "elegir_una", "Zona horaria del negocio"),
      valores: [{ valor: "America/Bogota", etiqueta: "Colombia (Bogotá)", nota: "" }],
    },
    {
      ...opcion("brand_voice", "voz", "texto_largo", "Voz de marca"),
      ejemplo: "Cercana y breve.",
      explicacion: "Guía el estilo de cada respuesta. Se usa en todos los turnos cuando está escrita.",
    },
  ],
};

/** El mismo catálogo con el grupo viejo: el panel debe mover Voz de marca igual. */
const catalogoIdentidadViejo: CatalogoConfig = {
  ...catalogoIdentidad,
  opciones: catalogoIdentidad.opciones.map((o) => (o.clave === "brand_voice" ? { ...o, grupo: "identidad" } : o)),
};

function montar(props: Partial<Parameters<typeof SettingsTabs>[0]> = {}) {
  return render(
    <FeedbackProviders>
      <SettingsTabs
        settings={ajustes}
        webChat={chatWeb}
        advanced={ajustesAvanzados as Parameters<typeof SettingsTabs>[0]["advanced"]}
        media={ajustesMultimedia as Parameters<typeof SettingsTabs>[0]["media"]}
        catalogo={catalogo}
        bajas={null}
        waweb={null}
        datosCliente={{ puedeEditar: true, aviso: null }}
        {...props}
      />
    </FeedbackProviders>,
  );
}

/** Fila del resumen (rediseño B): el nombre del ajuste y su valor actual. */
const fila = (nombre: string | RegExp) => screen.getByRole("button", { name: typeof nombre === "string" ? new RegExp(`^${nombre}`) : nombre });
const cajon = () => screen.getByRole("dialog");
const titulo = () => within(cajon()).getByRole("heading", { level: 2 });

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
});

beforeEach(() => window.history.replaceState(null, "", "/settings"));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("resumen de Configuración (rediseño B)", () => {
  it("agrupa los ajustes por tarea y muestra el valor de cada uno", () => {
    montar();
    for (const grupo of ["Mi negocio", "Cómo responde", "Canales y medios", "Avanzado"]) {
      expect(screen.getByRole("heading", { name: grupo })).toBeTruthy();
    }
    // Memoria se lee en palabras.
    expect(fila("Memoria").textContent).toMatch(/Recuerda \d+ mensajes/);
    expect(fila("Chat web").textContent).toMatch(/Apagado|Activo en/);
    // WhatsApp Web y Cuenta y proveedor son del equipo de SolversHub: sin master no aparecen (CFG-04).
    expect(screen.queryByRole("button", { name: /^WhatsApp Web/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /^Cuenta y proveedor/ })).toBeNull();
    // Sin sección pedida no hay cajón abierto.
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("el master ve Cuenta y proveedor", () => {
    montar({ esMaster: true });
    expect(fila("Cuenta y proveedor").textContent).toContain("deepseek · deepseek-chat");
    // Herramientas del negocio se retiró con el v2 (HU-AOS-91): las tools viven en cada agente.
    expect(screen.queryByRole("button", { name: /^Herramientas del agente/ })).toBeNull();
  });

  it("Cuenta y proveedor deja solo el LLM propio y las evals: sin spec, versiones ni guardrails (HU-AOS-91)", () => {
    montar({ defaultSeccion: "agentspec", esMaster: true });
    const cajon = screen.getByRole("dialog");
    expect(cajon.textContent).toContain("Proveedor LLM");
    expect(cajon.textContent).toContain("Últimas corridas de evals");
    expect(cajon.textContent).toContain("Los guardrails y las tools de cada agente se configuran en el agente.");
    for (const retirado of ["Editor crudo del AgentSpec", "Versiones del agente", "Guardrails personalizados"]) {
      expect(cajon.textContent).not.toContain(retirado);
    }
  });

  it("captar leads y mensajes fallidos son filas que abren su cajón, sin ir a otra vista (CFG-11)", async () => {
    montar({
      fallidos: 2,
      contenidoCaptarLeads: <p>Formulario de captación</p>,
      contenidoFallidos: <p>Tabla de fallidos</p>,
    });
    expect(screen.queryByRole("link", { name: /^Habilidades/ })).toBeNull();
    expect(screen.queryByRole("link", { name: /^Captar leads/ })).toBeNull();
    expect(screen.queryByRole("link", { name: /^Mensajes fallidos/ })).toBeNull();

    fireEvent.click(fila(/^Mensajes fallidos.*2 por reintentar/));
    expect(await screen.findByRole("dialog")).toBeTruthy();
    expect(titulo().textContent).toBe("Mensajes fallidos");
    expect(within(cajon()).getByText("Tabla de fallidos")).toBeTruthy();
    expect(window.location.search).toBe("?seccion=mensajes-fallidos");
    fireEvent.keyDown(cajon(), { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(window.location.search).toBe("");

    fireEvent.click(fila("Captar leads"));
    expect(await screen.findByRole("dialog")).toBeTruthy();
    expect(titulo().textContent).toBe("Captar leads");
    expect(within(cajon()).getByText("Formulario de captación")).toBeTruthy();
  });

  it("tocar un ajuste lo abre en un cajón y escribe ?seccion= en la URL", async () => {
    montar();
    fireEvent.click(fila("Memoria"));
    expect(await screen.findByRole("dialog")).toBeTruthy();
    expect(titulo().textContent).toBe("Memoria");
    expect(within(cajon()).getByRole("group", { name: "Cuánto recuerda de la conversación" })).toBeTruthy();
    expect(window.location.search).toBe("?seccion=memoria");
  });

  it("?seccion= abre ese ajuste y le gana a ?tab=", () => {
    montar({ defaultSeccion: "cerebro", defaultTab: "memory" });
    expect(titulo().textContent).toBe("Cerebro");
  });

  it("?seccion= de un extra abre solo ese cajón, sin Identidad debajo (A-37)", async () => {
    montar({ defaultSeccion: "captar-leads" });
    await waitFor(() => expect(screen.getAllByRole("dialog")).toHaveLength(1));
    expect(screen.getByRole("dialog").textContent).not.toContain("Nombre del asistente");
  });

  it("?tab= sigue valiendo, con los ids de la antigua pantalla y los del panel clásico", () => {
    montar({ defaultTab: "brain" });
    expect(titulo().textContent).toBe("Cerebro");
    cleanup();
    montar({ defaultTab: "web-chat" });
    expect(titulo().textContent).toBe("Chat web");
    cleanup();
    montar({ defaultTab: "avanzado", esMaster: true });
    expect(titulo().textContent).toBe("Cuenta y proveedor");
  });

  it("Horario muestra solo sus campos del formulario de identidad", () => {
    montar({ defaultSeccion: "horario" });
    expect(within(cajon()).getByLabelText("Escalar tras turnos")).toBeTruthy();
    expect(within(cajon()).queryByLabelText("Nombre del asistente")).toBeNull();
  });

  it("la ayuda de la moneda aclara que el cobro usa la de cada habilidad, y la moneda se elige de una lista", () => {
    montar({ defaultSeccion: "identidad" });
    expect(screen.getByText(/el cobro usa la moneda de cada habilidad/)).toBeTruthy();
    expect(within(cajon()).getByLabelText("Moneda").tagName).toBe("SELECT");
  });
});

describe("Identidad: carta de presentación y guardado por sección", () => {
  it("el resumen muestra nombre y moneda, y marca el asistente pausado", () => {
    montar({ settings: { ...ajustes, identity: { ...ajustes.identity, bot_paused: true } } });
    const filaIdentidad = fila("Identidad");
    expect(filaIdentidad.textContent).toContain("Asistente de prueba · COP");
    expect(filaIdentidad.textContent).toContain("Pausado");
  });

  it("la vista previa sigue al nombre y el pie guarda solo esta sección", () => {
    montar({ defaultSeccion: "identidad", catalogo: catalogoIdentidad });

    expect(within(cajon()).queryByText("Guardado conjunto")).toBeNull();
    expect(within(cajon()).getByText("Así te ve tu cliente")).toBeTruthy();

    fireEvent.change(within(cajon()).getByLabelText("Nombre del asistente"), { target: { value: "Sofía" } });
    expect(within(cajon()).getAllByText("Sofía").length).toBeGreaterThan(0);
    expect(within(cajon()).getByRole("button", { name: "Guardar cambios" })).toBeTruthy();
  });

  it("pausar pide confirmación; al guardar, el resumen y la vista previa lo reflejan", async () => {
    const fetchMock = vi.fn(async () => ({ ok: true, status: 200, json: async () => ({}) }));
    vi.stubGlobal("fetch", fetchMock);
    montar({ defaultSeccion: "identidad", catalogo: catalogoIdentidad });

    fireEvent.click(within(cajon()).getByRole("switch", { name: "Pausar el asistente" }));
    expect(within(cajon()).getByRole("alert").textContent).toMatch(/¿Pausar el asistente/);
    fireEvent.click(within(cajon()).getByRole("button", { name: "Sí, pausar" }));
    expect(within(cajon()).getByText("Pausado")).toBeTruthy();

    fireEvent.click(within(cajon()).getByRole("button", { name: /^Guardar/ }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(fetchMock).toHaveBeenCalledWith("/api/settings/identity", expect.objectContaining({ method: "PUT" }));
    expect(fila("Identidad").textContent).toContain("Pausado");
  });

  it("el idioma es un dato de solo lectura con salida, no un select deshabilitado", () => {
    montar({ defaultSeccion: "identidad", catalogo: catalogoIdentidad });

    expect(within(cajon()).queryByLabelText("Idioma del negocio")).toBeNull();
    expect(within(cajon()).getAllByText("Español").length).toBeGreaterThan(0);
    expect(within(cajon()).getByRole("link", { name: "Escríbenos" }).getAttribute("href")).toBe(
      "/help/06-solucion-de-problemas/04-soporte-y-tickets",
    );
  });
});

describe("Voz de marca", () => {
  it("se pinta en Voz y estilo y no en Identidad, aunque el catálogo viejo la mande en identidad", () => {
    montar({ defaultSeccion: "voz", catalogo: catalogoIdentidadViejo });
    expect(within(cajon()).getByLabelText("Voz de marca")).toBeTruthy();

    cleanup();
    montar({ defaultSeccion: "identidad", catalogo: catalogoIdentidadViejo });
    expect(within(cajon()).queryByLabelText("Voz de marca")).toBeNull();
  });

  it("sin voz de marca avisa qué pierde el asistente", () => {
    montar({
      defaultSeccion: "voz",
      catalogo: catalogoIdentidad,
      settings: { ...ajustes, identity: { ...ajustes.identity, brand_voice: "", brand_voice_warning: true } },
    });
    expect(within(cajon()).getByText(/Sin voz de marca/)).toBeTruthy();
  });
});

describe("cambios sin guardar", () => {
  it("cerrar con cambios pregunta; «Seguir editando» se queda y conserva lo escrito", async () => {
    montar({ defaultSeccion: "cerebro" });
    fireEvent.click(screen.getByRole("radio", { name: /Avanzado/ }));
    fireEvent.click(within(cajon()).getByRole("button", { name: "Cerrar" }));
    const pregunta = await screen.findByRole("alertdialog");
    expect(within(pregunta).getByText(/Si cierras «Cerebro», se pierde lo que cambiaste/)).toBeTruthy();
    fireEvent.click(within(pregunta).getByRole("button", { name: "Seguir editando" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    expect(screen.getByRole("radio", { name: /Avanzado/ }).getAttribute("aria-checked")).toBe("true");
  });

  it("«Descartar cambios» cierra el cajón y la URL vuelve al resumen", async () => {
    montar({ defaultSeccion: "cerebro" });
    window.history.replaceState(null, "", "/settings?seccion=cerebro");
    fireEvent.click(screen.getByRole("radio", { name: /Avanzado/ }));
    fireEvent.click(within(cajon()).getByRole("button", { name: "Cerrar" }));
    fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Descartar cambios" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(window.location.search).toBe("");
  });

  it("sin cambios cierra sin preguntar", async () => {
    montar({ defaultSeccion: "cerebro" });
    fireEvent.click(within(cajon()).getByRole("button", { name: "Cerrar" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });
});

describe("solo lectura", () => {
  it("quien solo puede ver no tiene botón de guardar y los campos quedan desactivados", () => {
    montar({ defaultSeccion: "memoria", puedeEditar: false });
    expect(screen.queryByRole("button", { name: "Guardar" })).toBeNull();
    expect(screen.getByText(/Solo puedes ver esta sección/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /^Avanzado: los números exactos/ }));
    // El `fieldset disabled` apaga el campo aunque el input no tenga `disabled` propio.
    expect(screen.getByLabelText(/Mensajes que recuerda/).matches(":disabled")).toBe(true);
  });
});

describe("limpieza de campos", () => {
  it("el parecido mínimo se apaga cuando no se busca conocimiento y lo explica", () => {
    montar({ defaultSeccion: "memoria", settings: { ...ajustes, memory: { short_term_turns: 10, rag_top_k: 0, rag_min_score: 0.3 } } });
    fireEvent.click(screen.getByRole("button", { name: /^Avanzado: los números exactos/ }));
    expect(screen.getByLabelText(/Parecido mínimo/)).toHaveProperty("disabled", true);
    expect(screen.getByText(/No aplica mientras el conocimiento a buscar sea 0/)).toBeTruthy();
  });

  it("el nombre del asistente ya no es `required` (no hacía nada con noValidate)", () => {
    montar({ defaultSeccion: "identidad" });
    expect((screen.getByLabelText("Nombre del asistente") as HTMLInputElement).required).toBe(false);
  });

  it("el horario se elige por día: la semana se lee y solo el día abierto muestra las horas (CFG-01)", () => {
    montar({
      defaultSeccion: "horario",
      catalogo: { ...catalogo, opciones: [...catalogo.opciones, opcion("business_ranges", "horario", "franjas", "Franjas de atención")] },
      settings: { ...ajustes, identity: { ...ajustes.identity, business_ranges: [{ day: 0, from: "09:00", to: "18:00" }] } },
    });

    // La semana se lee sin abrir el editor; el lunes ya está abierto.
    expect(screen.getByText(/Lun, 9:00 a. m. – 6:00 p. m./)).toBeTruthy();
    expect((screen.getByRole("switch", { name: "Abierto el lunes" }) as HTMLInputElement).checked).toBe(true);
    expect(screen.queryByLabelText("Lunes: abre")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /^Lunes.*Editar el horario/ }));
    expect((screen.getByLabelText("Lunes: abre") as HTMLSelectElement).value).toBe("09:00");
    expect((screen.getByLabelText("Lunes: cierra") as HTMLSelectElement).value).toBe("18:00");

    // Copiar el lunes no toca el domingo.
    fireEvent.click(screen.getByRole("button", { name: "Copiar a martes–viernes" }));
    expect((screen.getByRole("switch", { name: "Abierto el domingo" }) as HTMLInputElement).checked).toBe(false);
    expect(screen.queryByText(/Días: 0 Lun/)).toBeNull();

    // Encender el sábado le pone un horario por defecto y abre su editor.
    fireEvent.click(screen.getByRole("switch", { name: "Abierto el sábado" }));
    expect((screen.getByLabelText("Sábado: abre") as HTMLSelectElement).value).toBe("08:00");
    expect((screen.getByLabelText("Sábado: cierra") as HTMLSelectElement).value).toBe("18:00");
  });
});

describe("Cerebro: valores de los agentes nuevos, sin modelos (HU-CFG-15)", () => {
  it("el resumen del Cerebro dice el nivel y las respuestas, sin modelo ni «null»", () => {
    montar();
    const resumen = fila("Cerebro");
    expect(resumen.textContent).toContain("Estándar · respuestas precisas");
    expect(resumen.textContent).not.toMatch(/null|deepseek/i);
  });

  it("ni el master ni el gestor ven los campos de modelo, y se puede guardar", () => {
    for (const esMaster of [false, true]) {
      montar({ defaultSeccion: "cerebro", esMaster });
      expect(within(cajon()).queryByLabelText(/Modelo primario/)).toBeNull();
      expect(within(cajon()).queryByLabelText(/Modelo de razonamiento/)).toBeNull();
      expect(within(cajon()).queryByLabelText(/Modelo de respaldo/)).toBeNull();
      expect(within(cajon()).getByRole("button", { name: "Guardar" })).toBeTruthy();
      cleanup();
    }
  });

  it("el Cerebro avisa que no cambia los agentes actuales y ofrece los dos niveles con su gasto", () => {
    montar({ defaultSeccion: "cerebro" });
    expect(within(cajon()).getByText(/no cambia tus agentes actuales/)).toBeTruthy();
    expect(within(cajon()).getByRole("radio", { name: /Estándar · ≈ \d+ créditos por conversación/ })).toBeTruthy();
    expect(within(cajon()).getByRole("radio", { name: /Avanzado · ≈ \d+ créditos por conversación/ })).toBeTruthy();
  });

  it("guardar manda el nivel elegido, sin modelos, y el resumen lo refleja", async () => {
    const fetchMock = vi.fn(async () => ({ ok: true, status: 200, json: async () => ({}) }));
    vi.stubGlobal("fetch", fetchMock);
    montar({ defaultSeccion: "cerebro" });
    fireEvent.click(within(cajon()).getByRole("radio", { name: /Avanzado/ }));
    fireEvent.click(within(cajon()).getByRole("button", { name: "Guardar" }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/api/settings/brain");
    const cuerpo = JSON.parse(String(init.body));
    expect(cuerpo.nivel_ia).toBe("avanzado");
    // Los modelos viajan vacíos: la API los ignora para todos.
    expect([cuerpo.model_primary, cuerpo.model_router, cuerpo.model_fallback]).toEqual(["", null, null]);
  });

  it("si el plan no incluye el nivel (409), el cajón sigue abierto y no se guarda nada", async () => {
    const fetchMock = vi.fn(async () => ({
      ok: false,
      status: 409,
      json: async () => ({ error: "Tu plan Basic no incluye el nivel de IA Avanzado.", code: "plan_nivel_ia_not_included" }),
    }));
    vi.stubGlobal("fetch", fetchMock);
    montar({ defaultSeccion: "cerebro" });
    fireEvent.click(within(cajon()).getByRole("radio", { name: /Avanzado/ }));
    fireEvent.click(within(cajon()).getByRole("button", { name: "Guardar" }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    await waitFor(() => expect(screen.getAllByText(/no incluye el nivel de IA Avanzado/).length).toBeGreaterThan(0));
    expect(screen.getByRole("dialog")).toBeTruthy();
  });

  it("con un plan que no incluye Avanzado, la opción se atenúa y ofrece mejorar el plan", () => {
    montar({ defaultSeccion: "cerebro", incluyeAvanzado: false });
    expect(within(cajon()).getByRole("radio", { name: /Avanzado/ }).hasAttribute("disabled")).toBe(true);
    expect(within(cajon()).getByText("Tu plan no incluye el nivel Avanzado.")).toBeTruthy();
    expect(within(cajon()).getByRole("link", { name: /plan/i })).toBeTruthy();
  });
});
