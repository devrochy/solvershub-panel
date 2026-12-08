// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

import { ConfirmProvider } from "@/components/ui/confirm";
import type { Automatizacion, AutomatizacionesResponse } from "@/lib/api/types";

import { AutomatizacionesDelAjuste } from "./automatizaciones-del-ajuste";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/components/shell/formato", () => ({ useFormato: () => ({ fechaHora: (v: string) => v }) }));

function cron(parcial: Partial<Automatizacion>): Automatizacion {
  return {
    name: "pack_subscriptions.recordatorio",
    module: "Suscripciones",
    label: "Recordatorio de vencimiento",
    description: "Avisa antes del cobro.",
    pack: "pack_subscriptions",
    sensitive: false,
    configurable: true,
    admite_hora_local: false,
    admite_ventana: false,
    parametros: [],
    habilitada: true,
    hora_local: null,
    hora_local_por_defecto: null,
    hora_local_personalizada: false,
    ventana: null,
    next_run_at: null,
    last_run_at: null,
    last_status: null,
    last_resumen: null,
    last_acciones: null,
    acciones: ["enable", "disable"],
    ajuste: "pack_subscriptions",
    ...parcial,
  };
}

function respuesta(items: Automatizacion[]): AutomatizacionesResponse {
  return {
    items,
    resumen: {
      total: items.length,
      habilitadas: items.filter((i) => i.habilitada).length,
      apagadas: items.filter((i) => !i.habilitada).length,
      con_fallo: items.filter((i) => i.last_status === "failed").length,
    },
  };
}

function montar(props: Partial<Parameters<typeof AutomatizacionesDelAjuste>[0]> = {}) {
  return render(
    <ConfirmProvider>
      <AutomatizacionesDelAjuste ajuste="pack_subscriptions" puedeEditar={false} {...props} />
    </ConfirmProvider>,
  );
}

describe("AutomatizacionesDelAjuste (HU-CFG-19)", () => {
  const fetchFalso = vi.fn();
  beforeEach(() => {
    fetchFalso.mockReset();
    vi.stubGlobal("fetch", fetchFalso);
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("pide solo las de su ajuste y dice cuántas hay", async () => {
    fetchFalso.mockResolvedValue({
      ok: true,
      json: async () => respuesta([cron({}), cron({ name: "b", label: "Cobro", habilitada: false })]),
    });
    montar();
    expect(await screen.findByText("2 automatizaciones · 1 encendida")).toBeTruthy();
    expect(fetchFalso).toHaveBeenCalledWith("/api/automatizaciones?modulo=pack_subscriptions", { cache: "no-store" });
  });

  it("abre un cajón lateral con sus tarjetas", async () => {
    fetchFalso.mockResolvedValue({ ok: true, json: async () => respuesta([cron({})]) });
    montar({ titulo: "Automatizaciones de Suscripciones" });
    fireEvent.click(await screen.findByRole("button", { name: /Automatizaciones de Suscripciones/ }));
    const cajon = await screen.findByRole("dialog");
    expect(cajon.textContent).toContain("Recordatorio de vencimiento");
    // Sin permiso de escritura el interruptor no se puede mover.
    expect((screen.getByRole("switch") as HTMLButtonElement).disabled).toBe(true);
  });

  it("no pinta nada si el negocio no tiene ninguna de ese ajuste", async () => {
    fetchFalso.mockResolvedValue({ ok: true, json: async () => respuesta([]) });
    const { container } = montar({ ajuste: "pack_commerce" });
    await waitFor(() => expect(fetchFalso).toHaveBeenCalled());
    expect(container.querySelector("button")).toBeNull();
  });

  it("no pinta nada si no se pudo leer la lista", async () => {
    fetchFalso.mockResolvedValue({ ok: false, json: async () => ({}) });
    const { container } = montar();
    await waitFor(() => expect(fetchFalso).toHaveBeenCalled());
    expect(container.querySelector("button")).toBeNull();
  });

  it("se abre sola con un enlace antiguo a Configuración › Automatizaciones", async () => {
    fetchFalso.mockResolvedValue({ ok: true, json: async () => respuesta([cron({ ajuste: "plataforma" })]) });
    montar({ ajuste: "plataforma", abiertaAlInicio: true });
    expect(await screen.findByRole("dialog")).toBeTruthy();
  });
});
