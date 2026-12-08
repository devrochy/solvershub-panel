// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

import { SettingsTabs } from "@/app/(app)/configuracion/_components/settings-tabs";
import { FeedbackProviders } from "@/components/ui/providers";
import type { CatalogoConfig } from "@/lib/api/types";
import { CATALOGO_CON_ASISTENTE, PROPUESTA_DE_ATENCION } from "@/lib/testing/asistente-config";
import { ajustes, ajustesAvanzados, ajustesMultimedia, chatWeb } from "@/lib/testing/fixtures";

// El asistente dentro de Configuración (HU-CFG-11): dónde aparece, y que el formulario manual de debajo
// refleje el resultado y siga guardando como siempre.

// La fila de Automatizaciones (HU-CFG-19) pide su lista al montar: aquí no es lo que se prueba y contaría como una llamada más.
vi.mock("@/components/domain/automatizaciones-del-ajuste", () => ({ AutomatizacionesDelAjuste: () => null }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), prefetch: vi.fn(), back: vi.fn() }),
  usePathname: () => "/configuracion",
  useSearchParams: () => new URLSearchParams(),
}));

function montar(props: Partial<Parameters<typeof SettingsTabs>[0]> = {}) {
  return render(
    <FeedbackProviders>
      <SettingsTabs
        settings={ajustes}
        webChat={chatWeb}
        advanced={ajustesAvanzados as Parameters<typeof SettingsTabs>[0]["advanced"]}
        media={ajustesMultimedia as Parameters<typeof SettingsTabs>[0]["media"]}
        catalogo={CATALOGO_CON_ASISTENTE}
        bajas={null}
        waweb={null}
        datosCliente={{ puedeEditar: true, aviso: null }}
        {...props}
      />
    </FeedbackProviders>,
  );
}

const respuesta = (estado: number, cuerpo: unknown) => new Response(JSON.stringify(cuerpo), { status: estado });
const boton = () => screen.queryByRole("button", { name: "Ajustar con preguntas" });
// Por id (la clave del registro): el título del grupo «Horario de atención» comparte nombre con su campo.
const campo = (clave: string) => document.getElementById(clave) as HTMLInputElement;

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
  window.localStorage.clear();
  window.history.replaceState(null, "", "/configuracion");
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("«Ajustar con preguntas» en Configuración", () => {
  it("aparece en Voz y estilo y en Horario y escalamiento, y en ninguna otra sección", () => {
    montar({ defaultSeccion: "horario" });
    expect(boton()).toBeTruthy();
    expect(screen.getByText("Cuándo y cómo atiende")).toBeTruthy();
    cleanup();
    montar({ defaultSeccion: "voz" });
    expect(boton()).toBeTruthy();
    expect(screen.getByText("Cómo habla tu asistente")).toBeTruthy();
    for (const seccion of ["identidad", "calidad", "memoria", "cerebro"]) {
      cleanup();
      montar({ defaultSeccion: seccion });
      expect(boton(), seccion).toBeNull();
    }
  });

  it("sin permiso de edición, sin guion en el catálogo o con un catálogo viejo no hay botón ni error", () => {
    montar({ defaultSeccion: "horario", puedeEditar: false });
    expect(boton()).toBeNull();
    cleanup();
    montar({ defaultSeccion: "horario", catalogo: { ...CATALOGO_CON_ASISTENTE, asistente: [] } });
    expect(boton()).toBeNull();
    expect(campo("business_hours_mode")).toBeTruthy(); // el formulario sigue ahí
    cleanup();
    // Un backend anterior no manda el campo `asistente`.
    const { asistente: _omitido, ...viejo } = CATALOGO_CON_ASISTENTE; // eslint-disable-line @typescript-eslint/no-unused-vars
    montar({ defaultSeccion: "horario", catalogo: viejo as CatalogoConfig });
    expect(boton()).toBeNull();
    expect(campo("business_hours_mode")).toBeTruthy();
  });

  it("tras aplicar, el formulario manual de abajo ya muestra el resultado y guarda como siempre", async () => {
    // El horario del guion llega como franjas; el modo fuera de horario cambia de «bloquea» a «informativo».
    const aplicada = {
      ...PROPUESTA_DE_ATENCION,
      cambios: [
        PROPUESTA_DE_ATENCION.cambios![0],
        { clave: "business_hours_mode", etiqueta: "Fuera de horario", actual: "bloquea", propuesto: "informativo", editado_a_mano: false },
      ],
    };
    fetchMock
      .mockResolvedValueOnce(respuesta(200, aplicada))
      .mockResolvedValueOnce(respuesta(200, aplicada))
      .mockResolvedValueOnce(respuesta(200, {}));
    montar({ defaultSeccion: "horario" });
    expect((screen.getByRole("switch", { name: "Atiende siempre" }) as HTMLInputElement).checked).toBe(true);
    expect(screen.getByText("Siempre abierto, sin horario.")).toBeTruthy();
    expect(campo("business_hours_mode").value).toBe("bloquea");

    fireEvent.click(boton()!);
    // El asistente se abre encima del cajón de Horario.
    await screen.findByRole("radio", { name: /Lunes a viernes/ });
    fireEvent.click(screen.getByRole("radio", { name: /Lunes a viernes/ }));
    fireEvent.click(screen.getByRole("button", { name: "Siguiente" }));
    await screen.findByRole("heading", { level: 3, name: "¿Qué hace cuando escriben fuera de horario?" });
    fireEvent.click(screen.getByRole("radio", { name: "Responde igual" }));
    fireEvent.click(screen.getByRole("button", { name: "Ver los cambios" }));
    await screen.findByRole("list", { name: "Cambios propuestos" });
    fireEvent.click(screen.getByRole("button", { name: "Aplicar cambios" }));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Aplicar cambios" })).toBeNull());

    // Lunes a viernes quedan abiertos de 8:00 a. m. a 6:00 p. m. en el horario por días.
    // Como el modo queda «informativo», el horario se informa y no hay switch «Atiende siempre».
    expect(screen.queryByRole("switch", { name: "Atiende siempre" })).toBeNull();
    expect(screen.getByText(/El asistente responde siempre; este horario se usa para informar/)).toBeTruthy();
    for (const dia of ["lunes", "martes", "miércoles", "jueves", "viernes"]) {
      expect((screen.getByRole("switch", { name: `Abierto el ${dia}` }) as HTMLInputElement).checked).toBe(true);
    }
    expect(screen.getByText(/Lun a Vie, 8:00 a. m. – 6:00 p. m./)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /^Lunes.*Editar el horario/ }));
    expect((screen.getByLabelText("Lunes: abre") as HTMLSelectElement).value).toBe("08:00");
    expect((screen.getByRole("switch", { name: "Abierto el sábado" }) as HTMLInputElement).checked).toBe(false);
    expect(campo("business_hours_mode").value).toBe("informativo");

    // Guardar a mano manda lo que dejó el asistente.
    fireEvent.click(screen.getByRole("button", { name: /^Guardar/ }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3));
    const [url, init] = fetchMock.mock.calls[2] as [string, RequestInit];
    expect(url).toBe("/api/settings/identity");
    const cuerpo = JSON.parse(init.body as string) as { business_ranges: unknown[]; business_hours_mode: string };
    expect(cuerpo.business_hours_mode).toBe("informativo");
    expect(cuerpo.business_ranges).toHaveLength(5);
  }, 15_000);

  it("con cambios sin guardar, descartar los quita del formulario antes de abrir el asistente", async () => {
    montar({ defaultSeccion: "horario" });
    fireEvent.change(campo("business_hours_mode"), { target: { value: "informativo" } });
    expect(campo("business_hours_mode").value).toBe("informativo");

    fireEvent.click(boton()!);
    await screen.findByRole("alertdialog");
    fireEvent.click(screen.getByRole("button", { name: "Seguir editando" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    expect(campo("business_hours_mode").value).toBe("informativo"); // seguir editando no pierde nada

    fireEvent.click(boton()!);
    await screen.findByRole("alertdialog");
    fireEvent.click(screen.getByRole("button", { name: "Descartar y abrir" }));
    await screen.findByRole("dialog");
    expect(campo("business_hours_mode").value).toBe("bloquea"); // el asistente parte de lo guardado
  });
});
