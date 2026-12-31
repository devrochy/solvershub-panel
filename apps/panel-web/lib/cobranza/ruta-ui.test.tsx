// @vitest-environment jsdom
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";

import { FeedbackProviders } from "@/components/ui/providers";
import { fechaDeHoy } from "@/lib/cobranza/agenda";
import { violacionesGraves } from "@/lib/testing/axe";
import { resolverServidor } from "@/lib/testing/servidor";

// HU-COB-07: botones de la ruta y secciones de check-in de la ficha de la cartera.
const HOY = fechaDeHoy("America/Bogota");
const C = "/pack/cobranza";
const refresh = vi.fn();

const cartera = {
  id: "c1", nombre: "Ruta Centro", descripcion: null, gestor: "Pedro", tipo_interes: 20, num_cuotas: 24, moneda: "COP",
  estatus: "activo", clientes: 2, prestamos: 1, saldo: 100, mora: 10, cobrado_30d: 50, gastos_total: 5,
  reportes_diarios: [], caja: { saldo_inicial: 1, saldo_actual: 2, actualizado: "" }, liquidaciones: [], inyecciones: [],
  gastos: [], estadisticas: [],
};

const CLIENTES = [
  { id: "k1", cliente: "Ana", saldo: 10, mora: 12, riesgo: "rojo", lat: 4.7, lng: -74.05 },
  { id: "k2", cliente: "Luis", saldo: 20, mora: 0, riesgo: "blanco", lat: 4.71, lng: -74.06 },
];

let respuestas: Record<string, unknown> = {};

vi.mock("@/lib/api/server", async (original) => ({
  ...(await original<typeof import("@/lib/api/server")>()),
  getBusinessTimezone: vi.fn(async () => "America/Bogota"),
  apiFetch: vi.fn(async (ruta: string) => {
    const data = respuestas[ruta.split("?")[0]];
    return data === undefined ? { ok: false, status: 500, error: "Falló" } : { ok: true, status: 200, data };
  }),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh, prefetch: vi.fn(), back: vi.fn() }),
  usePathname: () => "/collections",
  useSearchParams: () => new URLSearchParams(),
  redirect: vi.fn(),
  notFound: vi.fn(),
}));

// El mapa carga Leaflet: aquí solo importa que se pinte con las paradas del plan.
vi.mock("@/components/domain/cobranza/mapa-ruta", () => ({
  MapaRuta: ({ paradas }: { paradas: unknown[] }) => <div data-testid="mapa-ruta">{paradas.length} paradas</div>,
}));

const fetchMock = vi.fn();

beforeEach(() => {
  refresh.mockClear();
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  respuestas = {
    [`${C}/portfolios/c1`]: cartera,
    [`${C}/portfolios/c1/route`]: {
      clientes: CLIENTES,
      plan: { orden: ["k2", "k1"], trayectos: [["k2", "k1"]], distancia_km: 3.4, tiempo_min: 20, fecha: HOY },
      real: { km: 3.9, puntos: [] },
    },
    [`${C}/portfolios/c1/checkins`]: {
      radio_m: 150, total: 5, fuera_de_zona: 1, sin_posicion: 0,
      items: [{ id: "v1", fecha: HOY, cliente: "Ana", resultado: "pago", zona_estado: "fuera_de_zona", distancia_m: 1800 }],
    },
  };
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function respuesta(status: number, cuerpo: unknown) {
  return { ok: status < 400, status, json: async () => cuerpo };
}

async function botones() {
  const { RouteOptimizeButton } = await import("@/app/(app)/collections/portfolios/[id]/_components/route-actions");
  render(
    <FeedbackProviders>
      <RouteOptimizeButton portfolioId="c1" />
    </FeedbackProviders>,
  );
}

async function pintar(pagina: ReactNode) {
  return render(<FeedbackProviders>{await resolverServidor(pagina)}</FeedbackProviders>);
}

describe("botones de la ruta", () => {
  it("optimizar llama a la API, cuenta lo que quedó sin ubicación y refresca", async () => {
    fetchMock.mockResolvedValue(respuesta(201, { orden: ["k1", "k2"], distancia_km: 3.4, tiempo_min: 20, sin_ubicar: ["k3"] }));
    await botones();
    fireEvent.click(screen.getByRole("button", { name: "Optimizar ruta" }));
    await waitFor(() => expect(screen.getByText(/Ruta optimizada: 3.4 km · 20 min/)).toBeTruthy());
    expect(screen.getByText(/1 cliente sin ubicación quedaron fuera/)).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith("/api/pack/cobranza/portfolios/c1/route/optimize", { method: "POST" });
    expect(refresh).toHaveBeenCalled();
  });

  it("sin clientes ubicados no es un error: explica qué falta", async () => {
    fetchMock.mockResolvedValue(respuesta(201, { orden: [], sin_ubicar: ["k1", "k2"] }));
    await botones();
    fireEvent.click(screen.getByRole("button", { name: "Optimizar ruta" }));
    await waitFor(() => expect(screen.getByText(/Todavía no hay clientes con ubicación/)).toBeTruthy());
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("si la API falla muestra su mensaje y no refresca", async () => {
    fetchMock.mockResolvedValue(respuesta(500, { error: "Sin conexión con el mapa" }));
    await botones();
    fireEvent.click(screen.getByRole("button", { name: "Optimizar ruta" }));
    await waitFor(() => expect(screen.getByText("Sin conexión con el mapa")).toBeTruthy());
    expect(refresh).not.toHaveBeenCalled();
  });

  it("ubicar pendientes informa cuántos se ubicaron", async () => {
    fetchMock.mockResolvedValue(respuesta(200, { ubicados: 3, sin_ubicar: 1, pendientes: 0 }));
    await botones();
    fireEvent.click(screen.getByRole("button", { name: "Ubicar clientes pendientes" }));
    await waitFor(() => expect(screen.getByText("3 ubicados, 1 sin encontrar la dirección.")).toBeTruthy());
    expect(fetchMock).toHaveBeenCalledWith("/api/pack/cobranza/portfolios/c1/clients/geolocate", { method: "POST" });
  });

  it("mientras trabaja bloquea los dos botones", async () => {
    fetchMock.mockReturnValue(new Promise(() => {}));
    await botones();
    fireEvent.click(screen.getByRole("button", { name: "Optimizar ruta" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Trabajando…" })).toBeTruthy());
    expect((screen.getByRole("button", { name: "Ubicar clientes pendientes" }) as HTMLButtonElement).disabled).toBe(true);
  });
});

describe("ficha de ruta de la cartera", () => {
  it("pinta el mapa, el plan contra lo real y las visitas fuera de zona", async () => {
    const { default: Ruta } = await import("@/app/(app)/collections/portfolios/[id]/(ficha)/route/page");
    const { container } = await pintar(await Ruta({ params: Promise.resolve({ id: "c1" }) }));
    expect(screen.getByTestId("mapa-ruta").textContent).toBe("2 paradas");
    expect(screen.getByText(/2 visitas · 3,4 km|2 visitas · 3.4 km/)).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Visitas fuera de zona" })).toBeTruthy();
    const fila = within(screen.getByRole("list", { name: "Visitas fuera de zona" }));
    expect(fila.getByText("Ana")).toBeTruthy();
    expect(fila.getByText("1,8 km")).toBeTruthy();
    expect(screen.getByText(/1 visita fuera de zona/)).toBeTruthy();
    expect(await violacionesGraves(container)).toEqual([]);
  });

  it("sin plan invita a optimizar y no pinta el mapa", async () => {
    respuestas[`${C}/portfolios/c1/route`] = { clientes: CLIENTES, plan: null };
    const { default: Ruta } = await import("@/app/(app)/collections/portfolios/[id]/(ficha)/route/page");
    await pintar(await Ruta({ params: Promise.resolve({ id: "c1" }) }));
    expect(screen.getByText(/Todavía no hay un plan/)).toBeTruthy();
    expect(screen.queryByTestId("mapa-ruta")).toBeNull();
  });

  it("con una API vieja sin check-ins omite la sección en vez de romper", async () => {
    delete respuestas[`${C}/portfolios/c1/checkins`];
    const { default: Ruta } = await import("@/app/(app)/collections/portfolios/[id]/(ficha)/route/page");
    await pintar(await Ruta({ params: Promise.resolve({ id: "c1" }) }));
    expect(screen.queryByRole("heading", { name: "Visitas fuera de zona" })).toBeNull();
    expect(screen.getByRole("heading", { name: "Ruta de hoy" })).toBeTruthy();
  });
});
