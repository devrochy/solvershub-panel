// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

import type { ReferidosProgramaOut } from "@/lib/api/types";

import { AnularReferido } from "./anular-referido";
import { FormularioDelPrograma } from "./formulario-del-programa";
import { InterruptorDelPrograma } from "./interruptor-del-programa";

// Acciones del master sobre el programa de referidos (SPEC-55, HU-REF-12).

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh, push: vi.fn(), replace: vi.fn() }) }));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("@/lib/toast-store", () => ({ toast }));

const fetchMock = vi.fn();
beforeEach(() => {
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  refresh.mockClear();
  toast.success.mockClear();
});

const ID = "3f1c2b6e-8a4d-4c1e-9b7a-2d5e6f708192";
const PROGRAMA: ReferidosProgramaOut = {
  vendedor_id: ID,
  activo: true,
  version: 2,
  espera_dias: 15,
  vigencia_atribucion_dias: 90,
  vigencia_pago_dias: 180,
  espera_sin_ciclo_max_dias: 90,
  proveedores_que_califican: ["wompi", "asistente"],
  referidor_plan_minimo: "free",
  tope_otorgados_mes_referidor: 5,
  tope_creditos_mes_referidor: 30000,
  tope_creditos_mes_programa: 300000,
  recompensas: { basic: { referidor: 3000, referido: 1500 }, premium: { referidor: 7000, referido: 3000 }, empresarial: { referidor: 18000, referido: 6000 } },
  techo_recompensa: 50000,
};

describe("anular un referido", () => {
  it("pide el motivo y no envía con menos de 3 caracteres", async () => {
    render(<AnularReferido id={ID} referido="Estudio Aurora" referidor="Clínica Sur" />);
    fireEvent.click(screen.getByRole("button", { name: /Anular el referido/ }));
    fireEvent.change(await screen.findByLabelText(/Motivo/), { target: { value: "ab" } });
    fireEvent.click(screen.getByRole("button", { name: "Anular referido" }));
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("anula con motivo y refresca la bandeja", async () => {
    fetchMock.mockResolvedValue(new Response("{}", { status: 200 }));
    render(<AnularReferido id={ID} referido="Estudio Aurora" referidor="Clínica Sur" />);
    fireEvent.click(screen.getByRole("button", { name: /Anular el referido/ }));
    fireEvent.change(await screen.findByLabelText(/Motivo/), { target: { value: "Cuenta duplicada" } });
    fireEvent.click(screen.getByRole("button", { name: "Anular referido" }));
    await waitFor(() => expect(refresh).toHaveBeenCalled());
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`/api/platform/referidos/${ID}/anular`);
    expect(JSON.parse(String(init.body))).toEqual({ motivo: "Cuenta duplicada" });
  });

  it("un 409 `ya_otorgado` se explica en el diálogo y refresca", async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ error: "x", code: "ya_otorgado" }), { status: 409 }));
    render(<AnularReferido id={ID} referido="Estudio Aurora" referidor="Clínica Sur" />);
    fireEvent.click(screen.getByRole("button", { name: /Anular el referido/ }));
    fireEvent.change(await screen.findByLabelText(/Motivo/), { target: { value: "Cuenta duplicada" } });
    fireEvent.click(screen.getByRole("button", { name: "Anular referido" }));
    expect((await screen.findByRole("alert")).textContent).toMatch(/ya recibió sus créditos/);
    expect(refresh).toHaveBeenCalled();
    expect(toast.success).not.toHaveBeenCalled();
  });
});

describe("interruptor del programa", () => {
  it("muestra el estado y apaga con motivo", async () => {
    fetchMock.mockResolvedValue(new Response("{}", { status: 200 }));
    render(<InterruptorDelPrograma activo />);
    expect(screen.getByText("Encendido")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Apagar programa" }));
    fireEvent.change(await screen.findByLabelText(/Motivo/), { target: { value: "Pausa por revisión" } });
    fireEvent.click(screen.getByRole("button", { name: "Apagar" }));
    await waitFor(() => expect(refresh).toHaveBeenCalled());
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/platform/referidos/programa/apagar");
    expect(JSON.parse(String(init.body))).toEqual({ motivo: "Pausa por revisión" });
  });

  it("encender sin motivo no envía, y un 409 muestra el mensaje del servidor", async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ error: "Aplica la migración 0161." }), { status: 409 }));
    render(<InterruptorDelPrograma activo={false} />);
    expect(screen.getByText("Apagado")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Encender programa" }));
    const dialogo = await screen.findByRole("dialog");
    fireEvent.click(dialogo.querySelector("button[type=submit]") as HTMLElement);
    expect((await screen.findByRole("alert")).textContent).toMatch(/motivo/);
    expect(fetchMock).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText(/Motivo/), { target: { value: "Lanzamiento" } });
    fireEvent.click(dialogo.querySelector("button[type=submit]") as HTMLElement);
    expect((await screen.findByRole("alert")).textContent).toMatch(/0161/);
  });
});

describe("formulario del programa", () => {
  it("guardar está apagado sin cambios y envía solo el parche", async () => {
    fetchMock.mockResolvedValue(new Response("{}", { status: 200 }));
    render(<FormularioDelPrograma programa={PROGRAMA} />);
    const guardar = screen.getByRole("button", { name: "Guardar configuración" }) as HTMLButtonElement;
    expect(guardar.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText(/Espera hasta el abono/), { target: { value: "20" } });
    expect(guardar.disabled).toBe(false);
    fireEvent.click(guardar);
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/platform/referidos/programa");
    expect(init.method).toBe("PUT");
    expect(JSON.parse(String(init.body))).toEqual({ espera_dias: 20 });
    await waitFor(() => expect(refresh).toHaveBeenCalled());
  });

  it("muestra los errores por campo del servidor", async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ error: "No se cambió nada.", fields: { espera_dias: "Fuera de rango." } }), { status: 400 }));
    render(<FormularioDelPrograma programa={PROGRAMA} />);
    fireEvent.change(screen.getByLabelText(/Espera hasta el abono/), { target: { value: "9999" } });
    fireEvent.click(screen.getByRole("button", { name: "Guardar configuración" }));
    expect(await screen.findByText("Fuera de rango.")).toBeTruthy();
  });
});
