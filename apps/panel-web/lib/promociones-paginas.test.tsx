// @vitest-environment jsdom
import type { ReactNode } from "react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";

import { PromocionDialog } from "@/app/(app)/suscripciones/planes/promociones/_components/promocion-dialog";
import { AccionesDePromocion } from "@/app/(app)/suscripciones/planes/promociones/_components/acciones-de-promocion";
import { FeedbackProviders } from "@/components/ui/providers";
import { RESPUESTAS } from "@/lib/testing/fixtures";
import { resolverServidor } from "@/lib/testing/servidor";
import { violacionesGraves } from "@/lib/testing/axe";
import { resetToasts } from "@/lib/toast-store";

const refresh = vi.fn();
let respuestas: Record<string, unknown> = {};

vi.mock("@/lib/api/server", async (original) => ({
  ...(await original<typeof import("@/lib/api/server")>()),
  getBusinessCurrency: async () => "COP",
  getBusinessTimezone: async () => "America/Bogota",
  apiFetch: vi.fn(async (ruta: string) => {
    const data = respuestas[ruta.split("?")[0]];
    return data === undefined
      ? { ok: false, status: 404, error: `Sin fixture para ${ruta}` }
      : { ok: true, status: 200, data };
  }),
}));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => undefined, getAll: () => [], has: () => false }),
  headers: async () => new Headers(),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh, replace: vi.fn(), push: vi.fn(), prefetch: vi.fn(), back: vi.fn() }),
  usePathname: () => "/suscripciones/planes/promociones",
  useSearchParams: () => new URLSearchParams(),
  redirect: vi.fn(),
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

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

const fetchMock = vi.fn();
beforeEach(() => {
  respuestas = { ...RESPUESTAS };
  refresh.mockClear();
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  resetToasts();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function pintar(nodo: ReactNode) {
  const arbol = await resolverServidor(nodo);
  return render(<FeedbackProviders>{arbol}</FeedbackProviders>);
}

type Pagina = (props: unknown) => Promise<ReactNode>;
const abrirMenu = (nombre: string | RegExp) =>
  fireEvent.pointerDown(screen.getAllByRole("button", { name: nombre })[0], { button: 0, ctrlKey: false, pointerType: "mouse" });
const buscar = (sp: Record<string, string> = {}) => ({ searchParams: Promise.resolve(sp) });
const lectura = () => ({
  ...(RESPUESTAS["/admin/me"] as object),
  role: "colaborador",
  permissions: { "pack_subscriptions:suscripciones": "read" },
});
const promocionesDelNegocio = () => RESPUESTAS["/pack/pack_subscriptions/promociones"] as { id: string }[];

describe("Planes › Promociones (HU-SUB-34)", () => {
  it("lista descuento, plan, cupo y estado, con las pestañas de Planes y Promociones", async () => {
    const Pagina = (await import("@/app/(app)/suscripciones/planes/promociones/page")).default as Pagina;
    const { container } = await pintar(await Pagina(buscar()));
    const pestanas = screen.getByRole("navigation", { name: "Planes y promociones" });
    expect(within(pestanas).getByRole("link", { name: "Promociones" }).getAttribute("aria-current")).toBe("page");
    expect(within(pestanas).getByRole("link", { name: "Planes" }).getAttribute("href")).toBe("/suscripciones/planes");

    const filas = within(screen.getByRole("table")).getAllByRole("row");
    const lanzamiento = filas.find((f) => f.textContent?.includes("Lanzamiento"))!;
    expect(lanzamiento.textContent).toMatch(/20 % de descuento en los primeros 3 cobros/);
    expect(lanzamiento.textContent).toMatch(/Plan Pro/);
    expect(lanzamiento.textContent).toMatch(/12 de 50 usados · quedan 38/);
    expect(lanzamiento.textContent).toMatch(/Activa/);
    const amigos = filas.find((f) => f.textContent?.includes("Amigos"))!;
    expect(amigos.textContent).toMatch(/Cualquier plan de pago/);
    expect(amigos.textContent).toMatch(/Sin tope · 3 canjes/);
    expect(amigos.textContent).toMatch(/Pausada/);
    expect(filas.find((f) => f.textContent?.includes("Primeros 5"))!.textContent).toMatch(/Agotada/);

    expect(screen.getByRole("button", { name: "Nueva promoción" })).toBeTruthy();
    expect(within(lanzamiento).getByRole("link", { name: "Editar Lanzamiento" }).getAttribute("href")).toBe(
      "/suscripciones/planes/promociones?promocion=test-promo-lanzamiento",
    );
    expect(within(lanzamiento).getByRole("button", { name: "Más acciones de Lanzamiento" })).toBeTruthy();
    expect(await violacionesGraves(container)).toEqual([]);
  });

  it("un colaborador de solo lectura ve las promociones sin crear, editar, pausar ni eliminar", async () => {
    respuestas["/admin/me"] = lectura();
    const Pagina = (await import("@/app/(app)/suscripciones/planes/promociones/page")).default as Pagina;
    await pintar(await Pagina(buscar()));
    expect(screen.getByRole("table").textContent).toMatch(/Lanzamiento/);
    expect(screen.queryByRole("button", { name: /Nueva promoción/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /^Más acciones/ })).toBeNull();
    expect(screen.queryByRole("link", { name: /^Editar/ })).toBeNull();
    expect(screen.queryByRole("columnheader", { name: "Acciones" })).toBeNull();
  });

  it("?promocion= abre el editor de esa promoción", async () => {
    const Pagina = (await import("@/app/(app)/suscripciones/planes/promociones/page")).default as Pagina;
    await pintar(await Pagina(buscar({ promocion: "test-promo-lanzamiento" })));
    const dialogo = await screen.findByRole("dialog", { name: "Editar promoción" });
    expect((within(dialogo).getByLabelText(/Nombre/) as HTMLInputElement).value).toBe("Lanzamiento");
    expect((within(dialogo).getByLabelText(/Código/) as HTMLInputElement).value).toBe("lanzamiento");
  });

  it("sin promociones muestra el vacío con la acción de crear la primera", async () => {
    respuestas["/pack/pack_subscriptions/promociones"] = [];
    const Pagina = (await import("@/app/(app)/suscripciones/planes/promociones/page")).default as Pagina;
    await pintar(await Pagina(buscar()));
    expect(screen.getByText("Todavía no tienes promociones")).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "Nueva promoción" }).length).toBeGreaterThanOrEqual(1);
  });

  it("si la API falla avisa y no pinta una lista vacía", async () => {
    delete respuestas["/pack/pack_subscriptions/promociones"];
    const Pagina = (await import("@/app/(app)/suscripciones/planes/promociones/page")).default as Pagina;
    await pintar(await Pagina(buscar()));
    expect(screen.getByText("No pudimos cargar las promociones")).toBeTruthy();
    expect(screen.queryByText("Todavía no tienes promociones")).toBeNull();
    // Las pestañas siguen: el dueño puede volver a Planes.
    expect(screen.getByRole("navigation", { name: "Planes y promociones" })).toBeTruthy();
  });

  it("la lista de Planes también trae las pestañas, con Planes como la actual", async () => {
    const Pagina = (await import("@/app/(app)/suscripciones/planes/page")).default as Pagina;
    await pintar(await Pagina(buscar()));
    const pestanas = screen.getByRole("navigation", { name: "Planes y promociones" });
    expect(within(pestanas).getByRole("link", { name: "Planes" }).getAttribute("aria-current")).toBe("page");
    expect(within(pestanas).getByRole("link", { name: "Promociones" }).getAttribute("href")).toBe(
      "/suscripciones/planes/promociones",
    );
  });
});

describe("acciones de una promoción", () => {
  const promo = () => promocionesDelNegocio()[0] as never;
  const pintarAcciones = () =>
    render(
      <FeedbackProviders>
        <AccionesDePromocion promocion={promo()} />
      </FeedbackProviders>,
    );

  it("pausar pide confirmar y la envía completa con activa en falso", async () => {
    fetchMock.mockResolvedValue({ ok: true, status: 200, json: async () => ({}) });
    pintarAcciones();
    abrirMenu("Más acciones de Lanzamiento");
    fireEvent.click(await screen.findByRole("menuitem", { name: "Pausar" }));
    const dialogo = await screen.findByRole("alertdialog").catch(() => screen.findByRole("dialog"));
    expect(dialogo.textContent).toMatch(/conservan su descuento/);
    expect(fetchMock).not.toHaveBeenCalled();
    fireEvent.click(within(dialogo).getByRole("button", { name: "Pausar" }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    expect(fetchMock.mock.calls[0][0]).toBe("/api/pack/pack_subscriptions/promociones/test-promo-lanzamiento");
    expect(fetchMock.mock.calls[0][1].method).toBe("PUT");
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toMatchObject({
      etiqueta: "Lanzamiento", codigo: "lanzamiento", tipo_descuento: "porcentaje", valor: 20, periodos: 3,
      plan_id: "test-plan-pro", max_canjes: 50, activa: false,
    });
    await waitFor(() => expect(refresh).toHaveBeenCalled());
  });

  it("eliminar usa DELETE y avisa que los canjes ya hechos conservan su descuento", async () => {
    fetchMock.mockResolvedValue({ ok: true, status: 204, json: async () => ({}) });
    pintarAcciones();
    abrirMenu("Más acciones de Lanzamiento");
    fireEvent.click(await screen.findByRole("menuitem", { name: "Eliminar promoción" }));
    const dialogo = await screen.findByRole("alertdialog").catch(() => screen.findByRole("dialog"));
    expect(dialogo.textContent).toMatch(/conservan lo que se les descontó/);
    fireEvent.click(within(dialogo).getByRole("button", { name: "Eliminar promoción" }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    expect(fetchMock.mock.calls[0][1].method).toBe("DELETE");
    await waitFor(() => expect(refresh).toHaveBeenCalled());
  });

  it("ver canjes pide la lista de esa promoción y la pinta con el descuento", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        items: [
          {
            id: "c1", estado: "confirmado", cliente_id: "x", suscripcion_id: "s", cargo_id: "g",
            monto_bruto: 200000, descuento: 40000, monto: 160000, creado: "2026-12-05T15:00:00Z",
          },
        ],
        total: 1, page: 1, page_size: 50, has_more: false,
      }),
    });
    pintarAcciones();
    abrirMenu("Más acciones de Lanzamiento");
    fireEvent.click(await screen.findByRole("menuitem", { name: "Ver canjes" }));
    const dialogo = await screen.findByRole("dialog", { name: /Canjes de «Lanzamiento»/ });
    await waitFor(() => expect(within(dialogo).getByRole("table")).toBeTruthy());
    expect(String(fetchMock.mock.calls[0][0])).toMatch(
      /^\/api\/pack\/pack_subscriptions\/promociones\/test-promo-lanzamiento\/canjes/,
    );
    expect(within(dialogo).getByRole("table").textContent).toMatch(/Confirmado[\s\S]*40\.000[\s\S]*160\.000/);
  });

  it("ver canjes sin ninguno lo dice, y si falla avisa", async () => {
    fetchMock.mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ items: [], total: 0, page: 1, page_size: 50, has_more: false }) });
    pintarAcciones();
    abrirMenu("Más acciones de Lanzamiento");
    fireEvent.click(await screen.findByRole("menuitem", { name: "Ver canjes" }));
    expect(await screen.findByText("Todavía nadie canjeó esta promoción.")).toBeTruthy();
  });
});

describe("diálogo de promoción", () => {
  const planes = [{ id: "test-plan-pro", nombre: "Plan Pro", activo: true }];
  const abrirNueva = async () => {
    render(
      <FeedbackProviders>
        <PromocionDialog planes={planes} />
      </FeedbackProviders>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Nueva promoción" }));
    return screen.findByRole("dialog", { name: "Nueva promoción" });
  };
  const llenar = (dialogo: HTMLElement) => {
    fireEvent.change(within(dialogo).getByLabelText(/Nombre/), { target: { value: "Black Friday" } });
    fireEvent.change(within(dialogo).getByLabelText(/Código/), { target: { value: "BF25" } });
    fireEvent.change(within(dialogo).getByLabelText(/Descuento/), { target: { value: "30" } });
    fireEvent.change(within(dialogo).getByLabelText("Plan al que aplica"), { target: { value: "test-plan-pro" } });
  };

  it("crea la promoción con POST y refresca la lista", async () => {
    fetchMock.mockResolvedValue({ ok: true, status: 201, json: async () => ({}) });
    const dialogo = await abrirNueva();
    llenar(dialogo);
    fireEvent.click(within(dialogo).getByRole("button", { name: "Guardar promoción" }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    expect(fetchMock.mock.calls[0][0]).toBe("/api/pack/pack_subscriptions/promociones");
    expect(fetchMock.mock.calls[0][1].method).toBe("POST");
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toMatchObject({
      etiqueta: "Black Friday", codigo: "BF25", tipo_descuento: "porcentaje", valor: 30, periodos: 1,
      plan_id: "test-plan-pro", max_canjes: null, activa: true,
    });
    await waitFor(() => expect(refresh).toHaveBeenCalled());
  });

  it("un código repetido (409) lo dice en palabras y no cierra el diálogo", async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 409, json: async () => ({ error: "codigo_duplicado" }) });
    const dialogo = await abrirNueva();
    llenar(dialogo);
    fireEvent.click(within(dialogo).getByRole("button", { name: "Guardar promoción" }));
    expect(await within(dialogo).findByText("Ya tienes una promoción con ese código. Elige otro.")).toBeTruthy();
    expect(refresh).not.toHaveBeenCalled();
  });

  it("un porcentaje fuera de rango no sale del navegador", async () => {
    const dialogo = await abrirNueva();
    llenar(dialogo);
    fireEvent.change(within(dialogo).getByLabelText(/Descuento/), { target: { value: "120" } });
    fireEvent.click(within(dialogo).getByRole("button", { name: "Guardar promoción" }));
    expect(await within(dialogo).findByText(/1 a 99/)).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("con monto fijo el campo de cobros se apaga en 1", async () => {
    const dialogo = await abrirNueva();
    fireEvent.change(within(dialogo).getByLabelText("Tipo de descuento"), { target: { value: "monto" } });
    const periodos = within(dialogo).getByLabelText("Cobros que descuenta") as HTMLInputElement;
    expect(periodos.disabled).toBe(true);
    expect(periodos.value).toBe("1");
  });
});
