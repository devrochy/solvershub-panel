// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BotonDeAyuda, ChatDeAyudaProvider, PanelDeAyuda } from "@/components/ayuda/chat-de-ayuda";
import { Sidebar } from "@/components/shell/sidebar";
import { me } from "@/lib/testing/fixtures";
import type { AyudaInicio, AyudaRespuesta } from "@/lib/api/types";
import { EVENTO_REPORTAR } from "@/lib/feedback";

let ruta = "/connections";
vi.mock("next/navigation", () => ({ usePathname: () => ruta, useRouter: () => ({}) }));

const INICIO: AyudaInicio = { disponible: true, sugerencias: ["¿Por dónde empiezo?"], correo_soporte: "soporte@example.com" };
const ID = "6f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b";
const CONVERSACION = "7f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b";
const RESPUESTA: AyudaRespuesta = {
  id: ID,
  conversacion_id: CONVERSACION,
  pregunta: "¿Cómo conecto WhatsApp?",
  respuesta: '1. Entra a **Conexiones**.\n2. <img src=x onerror="alert(1)"> Pulsa [Agregar](javascript:alert(1)).',
  resultado: "respondida",
  fuentes: [{ titulo: "Conectar WhatsApp", pagina: "Conexiones", slug: "02-guia/conexiones", ancla: "conectar-whatsapp" }],
  acciones: [],
  util: null,
  motivo_no_util: null,
  created_at: "2027-01-01T12:00:00Z",
};
const SIN_RESPUESTA: AyudaRespuesta = { ...RESPUESTA, resultado: "sin_respuesta", respuesta: "x", fuentes: [], acciones: ["reportar_problema", "escribir_a_soporte"] };

type Pedido = { url: string; init?: RequestInit };
let pedidos: Pedido[] = [];
let responder: (p: Pedido) => Response | Promise<Response>;
const json = (cuerpo: unknown, status = 200, headers?: HeadersInit) => new Response(JSON.stringify(cuerpo), { status, headers });
const preguntas = () => pedidos.filter((p) => p.url === "/api/help/questions");
const clave = (p: Pedido) => (p.init?.headers as Record<string, string>)["Idempotency-Key"];
const cuerpo = (p: Pedido) => JSON.parse(String(p.init?.body)) as Record<string, unknown>;

function pantalla(chica = false) {
  vi.stubGlobal("matchMedia", () => ({ matches: chica, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
}

beforeEach(() => {
  ruta = "/connections";
  pedidos = [];
  sessionStorage.clear();
  pantalla();
  responder = ({ url }) => {
    if (url.startsWith("/api/help?")) return json({ ...INICIO, sugerencias: ["¿Cómo pauso una conexión?"] });
    if (url === "/api/help/questions") return json(RESPUESTA, 201);
    return new Response(null, { status: 204 });
  };
  vi.stubGlobal("fetch", (url: string, init?: RequestInit) => {
    pedidos.push({ url, init });
    return Promise.resolve(responder({ url, init }));
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const arbol = (extra: Partial<Parameters<typeof ChatDeAyudaProvider>[0]> = {}) => (
  <ChatDeAyudaProvider inicio={INICIO} reportes memoria="ana:negocio" {...extra}>
    <BotonDeAyuda />
    <input aria-label="Formulario a medias" />
    <PanelDeAyuda />
  </ChatDeAyudaProvider>
);
const boton = () => screen.getByRole("button", { name: "Ayuda" });
const campo = () => screen.getByLabelText<HTMLTextAreaElement>("Tu pregunta");
function preguntar(texto = "¿Cómo conecto WhatsApp?") {
  fireEvent.change(campo(), { target: { value: texto } });
  fireEvent.keyDown(campo(), { key: "Enter" });
}

describe("Chat de ayuda", () => {
  it("apagada en el servidor, ni botón ni panel", () => {
    render(arbol({ inicio: null }));
    expect(screen.queryByRole("button")).toBeNull();
    expect(pedidos).toEqual([]);
  });

  it("se abre al lado, sin borrar lo escrito, con sugerencias de la sección, y Escape devuelve el foco", async () => {
    render(arbol());
    const formulario = screen.getByLabelText<HTMLInputElement>("Formulario a medias");
    fireEvent.change(formulario, { target: { value: "sin guardar" } });
    fireEvent.click(boton());
    expect(screen.getByRole("complementary", { name: "Ayuda" })).toBeTruthy();
    expect(screen.getByText(/Respuestas generadas con IA/)).toBeTruthy();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(campo());
    expect(await screen.findByRole("button", { name: "¿Cómo pauso una conexión?" })).toBeTruthy();
    expect(pedidos[0].url).toBe("/api/help?section=connections");
    fireEvent.keyDown(campo(), { key: "Escape" });
    expect(screen.queryByRole("complementary")).toBeNull();
    expect(document.activeElement).toBe(boton());
    expect(formulario.value).toBe("sin guardar");
  });

  it("responde con pasos y su fuente en otra pestaña; nada del modelo se vuelve HTML", async () => {
    render(arbol());
    fireEvent.click(boton());
    preguntar();
    const fuente = await screen.findByRole("link", { name: /Conectar WhatsApp/ });
    expect(fuente.getAttribute("href")).toBe("/help/02-guia/conexiones#conectar-whatsapp");
    expect(fuente.getAttribute("target")).toBe("_blank");
    const registro = screen.getByRole("log");
    expect(within(registro).getAllByRole("listitem")[0].textContent).toBe("Entra a Conexiones.");
    expect(registro.querySelector("img")).toBeNull();
    expect(within(registro).getAllByRole("link")).toHaveLength(1);
    expect(registro.textContent).toContain("<img src=x");
    expect(cuerpo(preguntas()[0])).toEqual({ pregunta: "¿Cómo conecto WhatsApp?", conversacion_id: null, ruta: "/connections" });
    expect(campo().value).toBe("");
  });

  it("la conversación sigue al cambiar de sección y la repregunta va en ella", async () => {
    const { rerender } = render(arbol());
    fireEvent.click(boton());
    preguntar();
    await screen.findByText("¿Te sirvió?");
    ruta = "/customers";
    rerender(arbol());
    expect(screen.getByText("¿Te sirvió?")).toBeTruthy();
    preguntar("¿y cuánto demora?");
    await waitFor(() => expect(preguntas()).toHaveLength(2));
    expect(cuerpo(preguntas()[1])).toMatchObject({ conversacion_id: CONVERSACION, ruta: "/customers" });
    await waitFor(() => expect(screen.getAllByText("¿Te sirvió?").length).toBeGreaterThan(1));
    fireEvent.click(screen.getByRole("button", { name: "Nueva pregunta" }));
    expect(screen.queryByText("¿Te sirvió?")).toBeNull();
    preguntar("otra cosa");
    await waitFor(() => expect(preguntas()).toHaveLength(3));
    expect(cuerpo(preguntas()[2]).conversacion_id).toBeNull();
  });

  it("al recargar recupera la conversación de esa persona y no la de otra", async () => {
    sessionStorage.setItem("sh:ayuda:ana:negocio", CONVERSACION);
    const normal = responder;
    responder = (p) => (p.url.includes("/conversations/") ? json({ conversacion_id: CONVERSACION, preguntas: [RESPUESTA] }) : normal(p));
    const { unmount } = render(arbol());
    fireEvent.click(boton());
    expect(await screen.findByText("¿Te sirvió?")).toBeTruthy();
    unmount();
    pedidos = [];
    render(arbol({ memoria: "luis:negocio" }));
    fireEvent.click(boton());
    await waitFor(() => expect(pedidos.length).toBeGreaterThan(0));
    expect(pedidos.some((p) => p.url.includes("/conversations/"))).toBe(false);
  });

  it("sin respuesta: el reporte se abre con la pregunta escrita y no se envía solo", async () => {
    responder = ({ url }) => (url === "/api/help/questions" ? json(SIN_RESPUESTA, 201) : json(INICIO));
    const abierto = vi.fn();
    window.addEventListener(EVENTO_REPORTAR, abierto);
    render(arbol());
    fireEvent.click(boton());
    preguntar("¿hacen envíos a Marte?");
    fireEvent.click(await screen.findByRole("button", { name: "Reportar un problema" }));
    window.removeEventListener(EVENTO_REPORTAR, abierto);
    const { detail } = abierto.mock.calls[0][0] as CustomEvent<{ titulo: string; descripcion: string }>;
    expect(detail.titulo).toBe("¿hacen envíos a Marte?");
    expect(detail.descripcion).toContain("¿hacen envíos a Marte?");
    expect(pedidos.some((p) => p.url.includes("feedback"))).toBe(false);
    fireEvent.click(boton());
    expect(screen.getByRole("link", { name: "Escribir a soporte" }).getAttribute("href")).toBe("mailto:soporte@example.com");
  });

  it("con los reportes apagados solo queda el correo", async () => {
    responder = ({ url }) => (url === "/api/help/questions" ? json(SIN_RESPUESTA, 201) : json(INICIO));
    render(arbol({ reportes: false }));
    fireEvent.click(boton());
    preguntar();
    await screen.findByRole("link", { name: "Escribir a soporte" });
    expect(screen.queryByRole("button", { name: "Reportar un problema" })).toBeNull();
  });

  it("califica, da el motivo y lo cambia; si no se guarda, vuelve atrás", async () => {
    render(arbol());
    fireEvent.click(boton());
    preguntar();
    fireEvent.click(await screen.findByRole("button", { name: "No me sirvió" }));
    fireEvent.click(screen.getByRole("button", { name: "Incompleta" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Incompleta" }).getAttribute("aria-pressed")).toBe("true"));
    fireEvent.click(screen.getByRole("button", { name: "Sí, me sirvió" }));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Incompleta" })).toBeNull());
    expect(pedidos.filter((p) => p.url.endsWith("/rating")).map(cuerpo)).toEqual([
      { util: false, motivo_no_util: null },
      { util: false, motivo_no_util: "incompleta" },
      { util: true, motivo_no_util: null },
    ]);
    responder = () => json({ error: "x" }, 502);
    fireEvent.click(screen.getByRole("button", { name: "No me sirvió" }));
    expect(await screen.findByText(/No pudimos guardar tu calificación/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Sí, me sirvió" }).getAttribute("aria-pressed")).toBe("true");
  });

  it("el reintento repite la clave; si la clave venció, usa otra", async () => {
    const fallos = [json({ error: "No pudimos responder ahora. Intenta de nuevo.", code: "ayuda_no_disponible" }, 503), json({ error: "Venció", code: "idempotency_key_vencida" }, 409)];
    const normal = responder;
    responder = (p) => (p.url === "/api/help/questions" && fallos.length ? fallos.shift()! : normal(p));
    render(arbol());
    fireEvent.click(boton());
    preguntar();
    for (const texto of [/No pudimos responder ahora/, /Venció/]) {
      await screen.findByText(texto);
      fireEvent.click(screen.getByRole("button", { name: "Intentar de nuevo" }));
    }
    await screen.findByText("¿Te sirvió?");
    const [a, b, c] = preguntas().map(clave);
    expect(a).toBe(b);
    expect(c).not.toBe(b);
    expect(screen.getAllByText("¿Cómo conecto WhatsApp?")).toHaveLength(1);
  });

  it("en el límite dice cuándo volver y conserva la pregunta", async () => {
    responder = ({ url }) => (url === "/api/help/questions" ? json({ error: "Puedes volver a preguntar en 12 min.", code: "demasiadas_preguntas" }, 429) : json(INICIO));
    render(arbol());
    fireEvent.click(boton());
    preguntar();
    expect(await screen.findByText(/en 12 min/)).toBeTruthy();
    expect(screen.getByText("¿Cómo conecto WhatsApp?")).toBeTruthy();
  });

  it("mientras espera no se puede mandar otra; Mayús+Enter hace un salto de línea", async () => {
    let soltar: (r: Response) => void = () => {};
    responder = ({ url }) => (url === "/api/help/questions" ? new Promise<Response>((ok) => (soltar = ok)) : json(INICIO));
    render(arbol());
    fireEvent.click(boton());
    fireEvent.change(campo(), { target: { value: "hola qué tal" } });
    fireEvent.keyDown(campo(), { key: "Enter", shiftKey: true });
    expect(preguntas()).toHaveLength(0);
    preguntar();
    expect(await screen.findByText("Buscando en la guía…")).toBeTruthy();
    preguntar("otra");
    expect(preguntas()).toHaveLength(1);
    soltar(json(RESPUESTA, 201));
    await screen.findByText("¿Te sirvió?");
  });

  it("en celular es una hoja modal que se cierra y devuelve el foco", async () => {
    pantalla(true);
    render(arbol());
    fireEvent.click(boton());
    expect(await screen.findByRole("dialog", { name: "Ayuda" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Cerrar la ayuda" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(boton()));
  });

  it("al abrirse, el menú automático se pliega; el que la persona fijó no cambia", () => {
    for (const [modo, abierta] of [["auto", "w-[72px] 2xl:w-64"], ["expandida", "w-64"]] as const) {
      const { container } = render(
        <ChatDeAyudaProvider inicio={INICIO} reportes memoria="ana:negocio">
          <Sidebar me={me} packs={{}} modo={modo} />
          <BotonDeAyuda />
        </ChatDeAyudaProvider>,
      );
      fireEvent.click(boton());
      expect(container.querySelector("aside[data-modo]")?.className).toContain(abierta);
      cleanup();
    }
  });

  it("no tiene violaciones de accesibilidad graves", async () => {
    const { container } = render(arbol());
    fireEvent.click(boton());
    preguntar();
    fireEvent.click(await screen.findByRole("button", { name: "No me sirvió" }));
    const { violations } = await axe.run(container, { rules: { "color-contrast": { enabled: false }, region: { enabled: false } } });
    expect(violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id)).toEqual([]);
  });
});
