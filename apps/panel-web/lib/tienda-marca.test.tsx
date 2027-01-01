// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

import { DialogoPreguntas } from "@/app/(app)/commerce/store/_components/ia";
import { FeedbackProviders } from "@/components/ui/providers";
import { ManualIlegible, type Manual, type Preparado } from "@/lib/manual-pdf";
import { violacionesGraves } from "@/lib/testing/axe";
import type { Generaciones } from "@/lib/tienda-ia";
import type { DatosMarca, Lectura } from "@/lib/tienda-marca";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn(), replace: vi.fn() }), usePathname: () => "/commerce/store", useSearchParams: () => new URLSearchParams() }));
const abrirManual = vi.fn();
vi.mock("@/lib/manual-pdf", async (original) => ({
  ...(await original<typeof import("@/lib/manual-pdf")>()),
  abrirManual: (a: File) => abrirManual(a),
  recortar: vi.fn(async () => new File(["png"], "logo.png", { type: "image/png" })),
}));

const ID = "bbbbbbbb-1111-4111-8111-111111111111";
const LOGO = "f".repeat(32);
const HUELLA = "a".repeat(64);
const LEIDA: Lectura = {
  id: ID, status: "lista", error_code: null, created_at: "2026-12-31T15:00:00Z", creditos: 1.9, modo: "texto", paginas: [1, 2, 3], confirmada: null, confirmada_at: null,
  encontrada: {
    colores: [{ color: "#7a3e1d", pagina: 2, revisar: false }, { color: "#e0a030", pagina: 2, revisar: true }],
    letra_titulos: { pedida: "Playfair Display", tipografia: "playfair", es_la_misma: true, pagina: 3, revisar: false },
    letra_textos: { pedida: "Gotham", tipografia: "montserrat", es_la_misma: false, pagina: 3, revisar: true },
    tono: { texto: "Cercano y sencillo.", cita: "Hablamos cercano", pagina: 3, revisar: false }, logo_pagina: 1, sin_leer: [],
  },
};
const CONFIRMADA: Lectura = { ...LEIDA, confirmada: { colores: ["#7a3e1d"], letra_titulos: "playfair", letra_textos: null, tono: "Cercano.", logo: LOGO } };
const MARCA: DatosMarca = { estimado: { creditos_texto: 2, creditos_hojas: [2, 4, 6, 8, 10], disponibles: 300, restantes_hoy: 3 }, ultima: null, confirmada: null, ya_leida: null };
const DATOS: Generaciones = { estimado: { creditos: 2, disponibles: 300, alcanza: true, restantes_hoy: 5 }, ultima: null, en_uso: null, deshacer: null, textos: {}, que_vende: "Café", colores: ["#111111"] };

const TEXTO: Preparado = { modo: "texto", hojas: [], paginas: [1, 2, 3].map((numero) => ({ numero, texto: "Café" })) };
const IMAGEN: Preparado = { modo: "imagen", hojas: [new Blob(["h"], { type: "image/jpeg" })], paginas: [1, 2, 3].map((numero) => ({ numero, texto: "" })) };
const manual = (c: Partial<Manual> = {}): Manual => ({
  huella: HUELLA, total: 3, preparar: vi.fn(async (_p, modo) => (modo === "imagen" ? IMAGEN : TEXTO)), dibujar: vi.fn(async () => document.createElement("canvas")), cerrar: vi.fn(), ...c,
});

let api: Record<string, (init?: RequestInit) => [unknown, number?]>;
const pedidas: { metodo: string; ruta: string; body: unknown }[] = [];
const llamada = (metodo: string, ruta: string) => pedidas.findLast((p) => p.metodo === metodo && p.ruta === ruta);
const alCambiarCosto = vi.fn(async () => undefined);
const alEmpezar = vi.fn();

async function abrir(datos = DATOS) {
  render(<FeedbackProviders><DialogoPreguntas datos={datos} conLogo={false} alCerrar={vi.fn()} alEmpezar={alEmpezar} alCambiarCosto={alCambiarCosto} /></FeedbackProviders>);
  await waitFor(() => expect(llamada("GET", "/marca")).toBeTruthy());
}
const boton = (name: string | RegExp) => screen.findByRole("button", { name });
const clic = async (name: string | RegExp) => fireEvent.click(await boton(name));
async function elegir(tipo = "application/pdf") {
  const input = await waitFor(() => {
    const i = document.querySelector<HTMLInputElement>('input[type="file"]');
    expect(i?.accept).toContain("application/pdf");
    return i!;
  });
  fireEvent.change(input, { target: { files: [new File(["%PDF"], "manual.pdf", { type: tipo })] } });
}

beforeAll(() => {
  window.matchMedia ??= ((query: string) => ({
    matches: false, media: query, onchange: null, addListener: () => undefined, removeListener: () => undefined,
    addEventListener: () => undefined, removeEventListener: () => undefined, dispatchEvent: () => false,
  })) as typeof window.matchMedia;
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});
beforeEach(() => {
  pedidas.length = 0;
  vi.clearAllMocks();
  abrirManual.mockResolvedValue(manual());
  api = {
    "GET /marca": () => [MARCA],
    [`GET /marca?huella=${HUELLA}`]: () => [MARCA],
    "POST /marca": () => [{ ...LEIDA, status: "en_cola", encontrada: null }, 202],
    [`GET /marca/${ID}`]: () => [LEIDA],
    [`PUT /marca/${ID}/confirmada`]: (i) => [{ ...LEIDA, confirmada: JSON.parse(String(i!.body)) }],
    "POST /logo": () => [{ logo: LOGO, colores: ["#ffffff"] }],
    "POST /generaciones": () => [{ id: ID }, 202],
  };
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
    const metodo = init?.method ?? "GET";
    const ruta = url.replace("/api/pack/commerce/tienda", "");
    pedidas.push({ metodo, ruta, body: init?.body });
    const [cuerpo, status = 200] = api[`${metodo} ${ruta}`](init);
    return new Response(JSON.stringify(cuerpo), { status });
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Leer mi manual de marca (HU-TDA-16)", () => {
  it("dice qué se envía y cuánto cuesta; al confirmar lee, se corrige y queda puesta en las propuestas", async () => {
    await abrir();
    await clic("Leer mi manual de marca");
    await elegir();
    expect(await screen.findByText(/el texto de las páginas: 3 en total\. El PDF se queda en tu equipo/)).toBeTruthy();
    expect(screen.getByText("Cuesta cerca de 2 créditos. Te quedan 300.")).toBeTruthy();
    expect(llamada("POST", "/marca")).toBeUndefined();
    await clic("Leer el manual");
    await screen.findByText(/^Leyendo tu manual/);
    const form = llamada("POST", "/marca")!.body as FormData;
    expect(JSON.parse(String(form.get("datos")))).toEqual({ huella: HUELLA, modo: "texto", paginas: TEXTO.paginas });
    expect([form.get("confirmo_creditos"), form.getAll("hojas").length]).toEqual(["2", 0]);

    expect(await screen.findByText(/^Esto encontramos/, {}, { timeout: 4000 })).toBeTruthy();
    expect(alCambiarCosto).toHaveBeenCalled();
    expect(screen.getAllByText("Revísalo")).toHaveLength(2);
    expect(screen.getByText("Tu manual pide Gotham. La más parecida que tenemos es Montserrat.")).toBeTruthy();
    expect(await violacionesGraves(document.body)).toEqual([]);
    await clic("Poner el color 2 como principal");
    fireEvent.change(screen.getByLabelText("Tono"), { target: { value: "  Muy cercano. " } });
    await clic("Usar este recorte como logo");
    await screen.findByText("Logo listo");
    await clic("Usar esta marca");
    expect(JSON.parse(String((await waitFor(() => llamada("PUT", `/marca/${ID}/confirmada`)!)).body))).toEqual({
      colores: ["#e0a030", "#7a3e1d"], letra_titulos: "playfair", letra_textos: "montserrat", tono: "Muy cercano.", logo: LOGO,
    });
    expect(await screen.findByText("Las dos propuestas respetarán: tu color principal, Playfair en los títulos y Montserrat en los textos.")).toBeTruthy();
    await clic("Generar las propuestas");
    await waitFor(() => expect(alEmpezar).toHaveBeenCalled());
    expect(JSON.parse(String(llamada("POST", "/generaciones")!.body)).respuestas).toMatchObject({
      colores: ["#e0a030", "#7a3e1d"], logo: LOGO, letra_titulos: "playfair", letra_textos: "montserrat", tono: "Muy cercano.", principal_fijo: true,
    });
  }, 20_000);

  it("al terminar una lectura, el cupo de hoy ya la descuenta", async () => {
    await abrir();
    await clic("Leer mi manual de marca");
    await elegir();
    await boton("Leer el manual");
    api["GET /marca"] = () => [{ ...MARCA, estimado: { ...MARCA.estimado, restantes_hoy: 0 } }];
    await clic("Leer el manual");
    await screen.findByText(/^Esto encontramos/, {}, { timeout: 4000 });
    await clic("Leer otro manual u otras páginas");
    expect(screen.getByText("Ya usaste las lecturas de hoy. Mañana puedes leer otro manual.")).toBeTruthy();
  }, 20_000);

  it("si el tono no se admite, el error sale junto al campo", async () => {
    api["GET /marca"] = () => [{ ...MARCA, ultima: LEIDA }];
    api[`PUT /marca/${ID}/confirmada`] = () => [{ error: "Revisa los campos marcados.", fields: { tono: "No se admiten enlaces dentro del texto." } }, 422];
    await abrir();
    await clic("Revisar lo que encontramos en tu manual");
    await clic("Usar esta marca");
    expect(await screen.findByText("No se admiten enlaces dentro del texto.")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Tono"), { target: { value: "Cercano." } });
    expect(screen.queryByText("No se admiten enlaces dentro del texto.")).toBeNull();
  }, 20_000);

  it("la marca ya confirmada aparece puesta, sin archivo ni costo, y se puede quitar", async () => {
    api["GET /marca"] = () => [{ ...MARCA, ultima: CONFIRMADA, confirmada: CONFIRMADA }];
    await abrir();
    await screen.findByText(/^Las dos propuestas respetarán/);
    expect((screen.getByLabelText("Color 1") as HTMLInputElement).value).toBe("#7a3e1d");
    expect(screen.getByText("Logo cargado")).toBeTruthy();
    await clic("No usarla");
    await clic("Generar las propuestas");
    await waitFor(() => expect(alEmpezar).toHaveBeenCalled());
    expect(JSON.parse(String(llamada("POST", "/generaciones")!.body)).respuestas).not.toHaveProperty("principal_fijo");
  });

  it("no pisa lo que ya se usó en propuestas más nuevas", async () => {
    api["GET /marca"] = () => [{ ...MARCA, confirmada: CONFIRMADA }];
    const respuestas = { que_vende: "Café", a_quien: "", estilo: "sobrio" as const, destacar: "", logo: null, colores: ["#222222"], tono: "", principal_fijo: false };
    await abrir({ ...DATOS, ultima: { id: ID, status: "lista", error_code: null, created_at: "2027-01-01T00:00:00Z", finished_at: null, creditos: 1, elegida: null, propuestas: [], respuestas } });
    await boton("Leer mi manual de marca");
    expect((screen.getByLabelText("Color 1") as HTMLInputElement).value).toBe("#222222");
  });

  it("una marca vuelta a confirmar después de las propuestas sí aparece, y avisa si el principal es muy claro", async () => {
    const clara = { ...CONFIRMADA, confirmada: { ...CONFIRMADA.confirmada!, colores: ["#ffeb3b"] }, confirmada_at: "2027-01-02T00:00:00Z" };
    api["GET /marca"] = () => [{ ...MARCA, confirmada: clara }];
    const respuestas = { que_vende: "Café", a_quien: "", estilo: "sobrio" as const, destacar: "", logo: null, colores: ["#222222"], tono: "", principal_fijo: false };
    await abrir({ ...DATOS, ultima: { id: ID, status: "lista", error_code: null, created_at: "2027-01-01T00:00:00Z", finished_at: null, creditos: 1, elegida: null, propuestas: [], respuestas } });
    await screen.findByText(/^Tu color principal es muy claro/);
    expect((screen.getByLabelText("Color 1") as HTMLInputElement).value).toBe("#ffeb3b");
  });

  it("si no se pudo ni empezar, lo dice", async () => {
    api["POST /marca"] = () => [{ ...LEIDA, status: "fallida", error_code: "cola", encontrada: null }, 202];
    await abrir();
    await clic("Leer mi manual de marca");
    await elegir();
    await clic("Leer el manual");
    await waitFor(() => expect(screen.getAllByRole("alert").some((a) => a.textContent)).toBe(true));
    await boton("Preparar estas páginas");
  });

  it("el mismo manual muestra lo ya leído sin pedirlo otra vez", async () => {
    api[`GET /marca?huella=${HUELLA}`] = () => [{ ...MARCA, ya_leida: LEIDA }];
    await abrir();
    await clic("Leer mi manual de marca");
    await elegir();
    await screen.findByText(/^Esto encontramos/);
    expect(llamada("POST", "/marca")).toBeUndefined();
  });

  it.each([["clave", /tiene clave/], ["danado", /No pudimos abrir/], ["lento", /tarda demasiado/], ["lector", /cargar el lector/]] as const)("%s: dice por qué y deja seguir", async (motivo, texto) => {
    abrirManual.mockRejectedValue(new ManualIlegible(motivo));
    await abrir();
    await clic("Leer mi manual de marca");
    await elegir();
    await screen.findByText(texto);
    await clic("Volver a las preguntas");
    await boton("Generar las propuestas");
    expect(pedidas.every((p) => p.metodo === "GET")).toBe(true);
  });

  it("escaneado: dice que manda imágenes, con su costo; si no se puede, lo dice antes", async () => {
    abrirManual.mockResolvedValue(manual({ preparar: vi.fn(async () => ({ ...IMAGEN, hojas: [...IMAGEN.hojas, ...IMAGEN.hojas] })) }));
    await abrir();
    await clic("Leer mi manual de marca");
    await elegir();
    await screen.findByText(/como imágenes: 3 en total/);
    expect(screen.getByText("Cuesta cerca de 4 créditos. Te quedan 300.")).toBeTruthy();
    api[`GET /marca?huella=${HUELLA}`] = () => [{ ...MARCA, estimado: { ...MARCA.estimado, creditos_hojas: [] } }];
    await elegir();
    await screen.findByText(/^Ahora no podemos leer manuales escaneados/);
    expect(screen.queryByRole("button", { name: "Leer el manual" })).toBeNull();
  });

  it("con más de 20 páginas el dueño elige cuáles", async () => {
    const m = manual({ total: 48 });
    abrirManual.mockResolvedValue(m);
    await abrir();
    await clic("Leer mi manual de marca");
    await elegir();
    const campo = await screen.findByLabelText("¿Qué páginas leemos?");
    expect(m.preparar).not.toHaveBeenCalled();
    fireEvent.change(campo, { target: { value: "1-30" } });
    expect(screen.getByText("Escribe hasta 20 páginas entre la 1 y la 48.")).toBeTruthy();
    fireEvent.change(campo, { target: { value: "40-42" } });
    await clic("Preparar estas páginas");
    await boton("Leer el manual");
    expect(m.preparar).toHaveBeenCalledWith([40, 41, 42], undefined);
  });

  it("si la IA falla lo dice, y sin lecturas hoy no deja pedir", async () => {
    api[`GET /marca/${ID}`] = () => [{ ...LEIDA, status: "fallida", error_code: "proveedor", encontrada: null }];
    api["GET /marca"] = () => [{ ...MARCA, ultima: { ...LEIDA, status: "corriendo", encontrada: null } }];
    await abrir();
    await clic("Ver cómo va la lectura");
    await screen.findByText(/^La IA no respondió/, {}, { timeout: 4000 });
    api[`GET /marca?huella=${HUELLA}`] = () => [{ ...MARCA, estimado: { ...MARCA.estimado, restantes_hoy: 0 } }];
    await elegir();
    expect(await boton("Leer el manual")).toHaveProperty("disabled", true);
  }, 10_000);

  it("si faltaron páginas lo dice; sin colores en el texto ofrece buscarlos en las imágenes", async () => {
    const m = manual();
    abrirManual.mockResolvedValue(m);
    api[`GET /marca?huella=${HUELLA}`] = () => [{ ...MARCA, ya_leida: { ...LEIDA, encontrada: { ...LEIDA.encontrada, colores: [], sin_leer: [3] } } }];
    await abrir();
    await clic("Leer mi manual de marca");
    await elegir();
    await screen.findByText("La IA no pudo leer estas páginas: 3. Solo se cobraron las demás.");
    await clic("Buscar los colores en las imágenes");
    await screen.findByText(/como imágenes: 3 en total/);
    expect(m.preparar).toHaveBeenCalledWith([1, 2, 3], "imagen");
  });

  it("al volver sin el archivo se revisa igual y solo se pide para el logo; el recuadro se mueve con el teclado", async () => {
    api["GET /marca"] = () => [{ ...MARCA, ultima: LEIDA }];
    await abrir();
    await clic("Revisar lo que encontramos en tu manual");
    await screen.findByText("Está en la página 1.");
    api[`GET /marca?huella=${HUELLA}`] = () => [{ ...MARCA, ya_leida: LEIDA }];
    await elegir();
    const caja = await screen.findByRole("group", { name: "Recuadro del logo" });
    fireEvent.keyDown(caja, { key: "ArrowRight" });
    fireEvent.keyDown(caja, { key: "ArrowDown", shiftKey: true });
    expect([caja.style.left, caja.style.height]).toEqual(["26%", "51%"]);
  });

  it("elegir el PDF para el logo no borra lo corregido, y un error posterior se ve aunque ya haya logo", async () => {
    const m = manual({ preparar: vi.fn(async () => { throw new ManualIlegible("danado"); }) });
    abrirManual.mockResolvedValue(m);
    const sinColores = { ...LEIDA, encontrada: { ...LEIDA.encontrada!, colores: [] } };
    api["GET /marca"] = () => [{ ...MARCA, ultima: sinColores }];
    api[`GET /marca?huella=${HUELLA}`] = () => [{ ...MARCA, ya_leida: sinColores }];
    await abrir();
    await clic("Revisar lo que encontramos en tu manual");
    fireEvent.change(await screen.findByLabelText("Tono"), { target: { value: "Lo que yo escribí." } });
    await elegir();
    await clic("Usar este recorte como logo");
    await screen.findByText("Logo listo");
    expect((screen.getByLabelText("Tono") as HTMLTextAreaElement).value).toBe("Lo que yo escribí.");
    await clic("Buscar los colores en las imágenes");
    await screen.findByText(/^No pudimos abrir este PDF/);
    expect((screen.getByLabelText("Tono") as HTMLTextAreaElement).value).toBe("Lo que yo escribí.");
  }, 20_000);

  it("si falló con la ventana cerrada, lo dice al volver", async () => {
    api["GET /marca"] = () => [{ ...MARCA, ultima: { ...LEIDA, status: "fallida", error_code: "proveedor", encontrada: null } }];
    await abrir();
    await clic("Leer mi manual de marca");
    await screen.findByText(/^La IA no respondió/);
  });

  it("con una API anterior no se ofrece", async () => {
    api["GET /marca"] = () => [{ error: "No existe" }, 404];
    await abrir();
    await boton("Generar las propuestas");
    expect(screen.queryByText("Manual de marca (opcional)")).toBeNull();
  });
});
