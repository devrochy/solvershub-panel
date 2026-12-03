// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

import { IdentityForm } from "@/app/(app)/configuracion/_components/identity-form";
import { FeedbackProviders } from "@/components/ui/providers";
import type { CatalogoConfig } from "@/lib/api/types";
import type { SeccionId } from "@/lib/configuracion-secciones";
import { ajustes } from "@/lib/testing/fixtures";

// Identidad, Horario, Voz y Calidad comparten formulario (el shell lo mantiene montado), pero cada
// sección guarda solo lo suyo: lo editado en otra queda sin enviar.

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), prefetch: vi.fn(), back: vi.fn() }),
  usePathname: () => "/configuracion",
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
    opcion("auto_escalate_after_turns", "escalamiento", "entero", "Escalar tras turnos"),
    opcion("guardrail_max_retries", "calidad", "entero", "Reintentos"),
    {
      ...opcion("disabled_guardrails", "calidad", "elegir_varias", "Validaciones desactivadas"),
      valores: [{ valor: "cob_promesa_check", etiqueta: "Promesas de pago", nota: "" }],
    },
  ],
  asistente: [],
};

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
  window.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});

const fetchMock = vi.fn();
beforeEach(() => {
  fetchMock.mockReset();
  fetchMock.mockResolvedValue(new Response(JSON.stringify({}), { status: 200 }));
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const identidad = ajustes.identity;
const formulario = (seccion: SeccionId, onGuardado = vi.fn()) => (
  <FeedbackProviders>
    <IdentityForm identity={identidad} catalogo={catalogo} seccion={seccion} onGuardado={onGuardado} />
  </FeedbackProviders>
);
const escribir = (etiqueta: string, valor: string) =>
  fireEvent.change(screen.getByLabelText(etiqueta), { target: { value: valor } });
const cuerpoEnviado = () => JSON.parse((fetchMock.mock.calls[0][1] as RequestInit).body as string) as Record<string, unknown>;

describe("Configuración guarda solo la sección que se está viendo", () => {
  it("lo editado en Horario no viaja al guardar desde Identidad, y sigue pendiente", async () => {
    const { rerender } = render(formulario("horario"));
    escribir("Escalar tras turnos", "9");

    rerender(formulario("identidad"));
    escribir("Nombre del asistente", "Sofía");
    fireEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const cuerpo = cuerpoEnviado();
    expect(cuerpo.assistant_name).toBe("Sofía");
    expect(cuerpo.auto_escalate_after_turns).toBe(identidad.auto_escalate_after_turns);

    // El cambio de Horario no se perdió ni se dio por guardado.
    rerender(formulario("horario"));
    expect((screen.getByLabelText("Escalar tras turnos") as HTMLInputElement).value).toBe("9");
  });

  it("un valor inválido en otra sección no bloquea el guardado de esta", async () => {
    const { rerender } = render(formulario("calidad"));
    escribir("Reintentos", "9999");

    rerender(formulario("identidad"));
    escribir("Nombre del asistente", "Sofía");
    fireEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    expect(cuerpoEnviado().guardrail_max_retries).toBe(identidad.guardrail_max_retries);
  });

  it("ya no hay rail «Guardado conjunto» ni aviso de que el guardado es compartido", () => {
    render(formulario("identidad"));
    expect(screen.queryByText("Guardado conjunto")).toBeNull();
    expect(screen.queryByText(/se guardan con un solo envío/)).toBeNull();
  });
});

describe("Calidad ya no ofrece apagar validaciones (HU-CFG-14)", () => {
  it("no muestra «Validaciones desactivadas»: se apagan desde los Ajustes de cada módulo", () => {
    render(formulario("calidad"));
    expect(screen.getByLabelText("Reintentos")).toBeTruthy();
    expect(screen.queryByText("Validaciones desactivadas")).toBeNull();
    expect(screen.queryByText("Promesas de pago")).toBeNull();
  });
});
