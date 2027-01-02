// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { abrirManual, paginasDe, recortar, type Manual } from "@/lib/manual-pdf";

let textos: string[] = [];
let falla: Error | null = null;
let medidas = { width: 400, height: 300 };
const destroy = vi.fn();
const opciones = vi.fn();
vi.mock("pdfjs-dist/legacy/build/pdf.mjs", () => ({
  version: "9.9.9",
  GlobalWorkerOptions: { workerSrc: "" },
  getDocument: (o: unknown) => {
    opciones(o);
    return {
      destroy,
      promise: falla ? Promise.reject(falla) : Promise.resolve({
        numPages: textos.length,
        getPage: async (n: number) => ({
          getTextContent: async () => ({ items: [{ str: textos[n - 1], hasEOL: true }, { type: "marca" }] }),
          getViewport: ({ scale }: { scale: number }) => ({ width: medidas.width * scale, height: medidas.height * scale }),
          render: () => ({ promise: Promise.resolve() }),
          cleanup: () => undefined,
        }),
      }),
    };
  },
}));

const drawImage = vi.fn();
const LARGO = "Nuestros colores de marca son el café y el ocre tostado";
const pdf = () => new File(["%PDF-1.7"], "manual.pdf", { type: "application/pdf" });
const abrir = (...t: string[]): Promise<Manual> => {
  textos = t;
  return abrirManual(pdf());
};

beforeEach(() => {
  falla = null;
  medidas = { width: 400, height: 300 };
  vi.clearAllMocks();
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({ fillRect: vi.fn(), drawImage } as never);
  vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(function (this: HTMLCanvasElement, cb, tipo) {
    cb(new Blob([`${this.width}x${this.height}`], { type: tipo }));
  });
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("abrir el manual en el navegador (HU-TDA-16)", () => {
  it("con texto manda el texto de cada página, y todo lo del lector sale del panel", async () => {
    const m = await abrir(LARGO, `${LARGO}   #7A3E1D`);
    expect(m.huella).toMatch(/^[0-9a-f]{64}$/);
    const p = await m.preparar([1, 2]);
    expect(p).toEqual({ modo: "texto", hojas: [], paginas: [{ numero: 1, texto: `${LARGO}\n` }, { numero: 2, texto: `${LARGO} #7A3E1D\n` }] });
    for (const [k, v] of Object.entries(opciones.mock.calls[0][0] as object)) if (k.endsWith("Url")) expect(v).toMatch(/^\/pdfjs\/9\.9\.9\//);
  });

  it("no manda medio carácter aunque el corte caiga en un emoji", async () => {
    const m = await abrir("a".repeat(4999) + "☕🫘".slice(1));
    const [p] = (await m.preparar([1])).paginas;
    expect(p.texto).toBe("a".repeat(4999));
  });

  it("si casi todo es dibujo manda hojas de cuatro páginas, sin texto", async () => {
    const m = await abrir("", "3", LARGO, "", "", "");
    const p = await m.preparar([1, 2, 3, 4, 5, 6]);
    expect([p.modo, p.hojas.length, p.hojas[0].type]).toEqual(["imagen", 2, "image/jpeg"]);
    expect(p.paginas.every((x) => x.texto === "")).toBe(true);
    // La quinta va arriba a la izquierda de la segunda hoja: el servidor sabe cuál es por el lugar.
    expect(drawImage.mock.calls.slice(0, 4).map((c) => [c[1] >= 800, c[2] >= 600])).toEqual([[false, false], [true, false], [false, true], [true, true]]);
    expect(drawImage.mock.calls[4].slice(1, 3)).toEqual([0, 0]);
  });

  it("una hoja muy pesada se guarda con menos detalle hasta que cabe", async () => {
    const calidades: unknown[] = [];
    vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation((cb, tipo, calidad) => {
      calidades.push(calidad);
      cb(new Blob([new Uint8Array(calidad! > 0.6 ? 2 * 1024 * 1024 + 1 : 10)], { type: tipo }));
    });
    const { hojas } = await (await abrir("")).preparar([1]);
    expect(hojas.map((h) => h.size)).toEqual([10]);
    expect(calidades).toEqual([0.85, 0.7, 0.5]);
  });

  it("se puede pedir como imagen aunque tenga texto", async () => {
    expect((await (await abrir(LARGO)).preparar([1], "imagen")).modo).toBe("imagen");
  });

  it.each([["PasswordException", "clave"], ["InvalidPDFException", "danado"]])("%s dice por qué no abre", async (name, motivo) => {
    falla = Object.assign(new Error("x"), { name });
    await expect(abrir()).rejects.toMatchObject({ motivo });
    expect(destroy).toHaveBeenCalled();
  });

  it("si tarda más de un minuto se cancela", async () => {
    vi.useFakeTimers();
    const lento = { ...pdf(), arrayBuffer: () => new Promise<ArrayBuffer>(() => undefined) } as unknown as File;
    const r = expect(abrirManual(lento)).rejects.toMatchObject({ motivo: "lento" });
    await vi.advanceTimersByTimeAsync(60_000);
    await r;
  });

  it("el tiempo con la pestaña oculta no cuenta", async () => {
    vi.useFakeTimers();
    const oculta = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
    const lento = { ...pdf(), arrayBuffer: () => new Promise<ArrayBuffer>(() => undefined) } as unknown as File;
    const fin = vi.fn();
    void abrirManual(lento).catch(fin);
    await vi.advanceTimersByTimeAsync(300_000);
    expect(fin).not.toHaveBeenCalled();
    oculta.mockReturnValue(false);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(fin).toHaveBeenCalledWith(expect.objectContaining({ motivo: "lento" }));
  });

  it("si el lector no se pudo descargar, no culpa al PDF", async () => {
    falla = new Error('Setting up fake worker failed: "Failed to fetch dynamically imported module".');
    await expect(abrir("")).rejects.toMatchObject({ motivo: "lector" });
  });

  it("un recorte pequeño de una hoja vertical no pide un dibujo más grande que el tope de Safari", async () => {
    medidas = { width: 595, height: 842 };
    const pagina = await (await abrir("")).dibujar(1, 4_000);
    expect(pagina.width * pagina.height).toBeLessThanOrEqual(16_100_000);
    expect(pagina.width).toBeGreaterThan(3_000);
  });

  it("recorta el recuadro como PNG", async () => {
    const logo = await recortar(await abrir(""), 1, { x: 0.5, y: 0.5, ancho: 0.25, alto: 0.25 });
    expect([logo.name, logo.type]).toEqual(["logo.png", "image/png"]);
    expect(await logo.text()).toBe("1000x750");
    expect(drawImage.mock.calls[0].slice(1)).toEqual([-2000, -1500]);
  });
});

describe("qué páginas", () => {
  it.each<[string, number, number[] | null]>([
    ["1-3, 7", 30, [1, 2, 3, 7]], ["7,1-2,2", 30, [1, 2, 7]], [" 4 – 5 ", 30, [4, 5]], ["1-20", 30, Array.from({ length: 20 }, (_, i) => i + 1)],
    ["1-21", 30, null], ["0-2", 30, null], ["5-3", 30, null], ["29-31", 30, null], ["", 30, null], ["a", 30, null], ["1,", 30, null],
  ])("%s de %i", (texto, total, esperado) => expect(paginasDe(texto, total)).toEqual(esperado));
});
