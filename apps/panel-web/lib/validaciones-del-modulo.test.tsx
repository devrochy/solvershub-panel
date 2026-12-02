// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

import { BotonAjustesModulo } from "@/components/domain/boton-ajustes-modulo";
import { ValidacionesDelModulo } from "@/components/domain/validaciones-del-modulo";
import { FeedbackProviders } from "@/components/ui/providers";
import type { ValidacionDeModulo } from "@/lib/api/types";

const validaciones: ValidacionDeModulo[] = [
  { name: "cob_promesa_check", plugin_id: "pack_cobranza", etiqueta: "Promesas de pago", explicacion: "Evita promesas falsas.", disabled: false },
  { name: "cob_suscripcion_check", plugin_id: "pack_cobranza", etiqueta: "Suscripción en cobranza", explicacion: "Evita cambios falsos.", disabled: true },
];

const fetchMock = vi.fn();
beforeEach(() => {
  fetchMock.mockReset();
  fetchMock.mockResolvedValue(new Response("{}", { status: 200 }));
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const montar = (puedeEditar = true) =>
  render(
    <FeedbackProviders>
      <ValidacionesDelModulo pluginId="pack_cobranza" validaciones={validaciones} puedeEditar={puedeEditar} />
    </FeedbackProviders>,
  );

describe("validaciones de un módulo (HU-CFG-14)", () => {
  it("muestra cada validación con su explicación y su estado", () => {
    montar();
    expect(screen.getByText("Evita promesas falsas.")).toBeTruthy();
    expect((screen.getByRole("switch", { name: /Promesas de pago/ })).getAttribute("aria-checked")).toBe("true");
    expect((screen.getByRole("switch", { name: /Suscripción en cobranza/ })).getAttribute("aria-checked")).toBe("false");
  });

  it("apagar una guarda solo las apagadas de este módulo, junto con la que ya estaba apagada", async () => {
    montar();
    fireEvent.click(screen.getByRole("switch", { name: /Promesas de pago/ }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/settings/guardrails");
    expect(JSON.parse(init.body as string)).toEqual({
      plugin_id: "pack_cobranza",
      disabled: ["cob_suscripcion_check", "cob_promesa_check"],
    });
    await waitFor(() => expect(screen.getByRole("switch", { name: /Promesas de pago/ }).getAttribute("aria-checked")).toBe("false"));
  });

  it("si el guardado falla, el interruptor vuelve a como estaba", async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ error: "No se pudo." }), { status: 500 }));
    montar();
    fireEvent.click(screen.getByRole("switch", { name: /Promesas de pago/ }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    await waitFor(() => expect(screen.getByRole("switch", { name: /Promesas de pago/ }).getAttribute("aria-checked")).toBe("true"));
  });

  it("sin permiso de escritura, los interruptores no se pueden cambiar", () => {
    montar(false);
    expect((screen.getByRole("switch", { name: /Promesas de pago/ }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("el botón «Ajustes» tiene nombre y lleva a la habilidad", () => {
    render(<BotonAjustesModulo pack="pack_calendar" modulo="Agenda" />);
    expect(screen.getByRole("link", { name: "Ajustes de Agenda" }).getAttribute("href")).toBe("/habilidades/pack_calendar");
  });
});
