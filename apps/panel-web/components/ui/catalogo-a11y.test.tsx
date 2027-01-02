// @vitest-environment jsdom
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
// `pure`: sin el cleanup automático tras cada `it`, para renderizar el catálogo una sola vez.
import { cleanup, render } from "@testing-library/react/pure";

import { Catalogo, GRUPOS } from "@/app/(dev)/catalog/_components/catalogo";
import { violacionesGraves } from "@/lib/testing/axe";
import { conTextos } from "@/lib/testing/textos";

// El catálogo muestra `ErrorDeCarga`, cuyo «Reintentar» usa el router.
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/catalog",
  useSearchParams: () => new URLSearchParams(),
}));

const PIEZAS = conTextos(() => GRUPOS.flatMap((g) => g.piezas.map((p) => ({ ...p, grupo: g.titulo }))));

/*
 * Cada `axe.run` recorre el documento entero aunque solo revise una parte: con el catálogo completo montado
 * (~4.500 nodos) pagaba ~600 ms fijos por corrida con cobertura, y los grupos tardaban 1–4,5 s. En el runner
 * cargado eso pasaba de 15 s y cortaba el primer test (2026-12-18). Ahora cada pieza se revisa en su propio `it`
 * con las demás piezas fuera del DOM: la más cara tarda <1 s con cobertura y el archivo, la mitad que antes.
 *
 * Lo que se pierde al aislar: las reglas que cruzan piezas (ids duplicados entre dos piezas, `aria-*` que apunta a
 * otra pieza, orden de títulos). Comparado nodo a nodo el 2026-12-18, aislado y completo dan los mismos 56
 * hallazgos salvo un `heading-order` moderado en «vistas», que este test no cuenta.
 */
describe("catálogo: sin violaciones graves de accesibilidad", () => {
  let contenedor: HTMLElement;
  // Cada pieza con un ancla (comentario) en su sitio, para sacarla y volverla a montar donde estaba.
  const secciones = new Map<string, { el: HTMLElement; ancla: Comment }>();

  beforeAll(() => {
    contenedor = render(<Catalogo />).container;
    for (const { id } of PIEZAS) {
      const el = contenedor.querySelector<HTMLElement>(`section[id="${id}"]`);
      if (!el) continue; // lo reporta su `it`
      const ancla = document.createComment(`pieza ${id}`);
      el.before(ancla);
      secciones.set(id, { el, ancla });
    }
  });

  /*
   * Deja montadas solo las piezas pedidas. Fija el estado completo (no restaura después): así, si un test se corta
   * con su corrida aún viva, el siguiente no depende de lo que aquel dejó. Va dentro del turno de axe (`preparar`).
   */
  const montarSolo = (ids: readonly string[] | "todas") => () => {
    for (const [id, { el, ancla }] of secciones) {
      const montar = ids === "todas" || ids.includes(id);
      if (montar && !el.isConnected) ancla.after(el);
      if (!montar && el.isConnected) el.remove();
    }
  };

  afterAll(() => {
    montarSolo("todas")();
    cleanup();
  });

  it.each(PIEZAS)("$grupo › $titulo", async ({ id }) => {
    const pieza = secciones.get(id);
    expect(pieza, `la pieza «${id}» del índice no está en el catálogo`).toBeTruthy();
    expect(await violacionesGraves(pieza!.el, { preparar: montarSolo([id]) })).toEqual([]);
  });

  // Lo que queda fuera de las piezas, también sin ellas montadas (2,4 s → 0,3 s con cobertura, mismos hallazgos).
  it("índice, cabecera y títulos de grupo", async () => {
    expect(await violacionesGraves(contenedor, { preparar: montarSolo([]) })).toEqual([]);
  });
});
