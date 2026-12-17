// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { FichaDeConfiguracion } from "@/components/domain/agentes/ficha-de-configuracion";
import type { Ficha } from "@/lib/ficha-de-configuracion";
import { violacionesGraves } from "@/lib/testing/axe";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const CON_AVISO: Ficha = {
  nombre: "Laura",
  resumen: { atiende: "Atiende en Chat web", cobra: "Cobra con contra entrega" },
  revisar: ["«Comprobar transferencia» está encendida, pero Laura no ofrece transferencia."],
  secciones: [
    { id: "cobra", titulo: "Con qué cobra", lineas: [{ texto: "Contra entrega · lo ofrece", estado: "ok" }, { texto: "Transferencia · no lo ofrece", estado: "info" }] },
    { id: "conversaciones", titulo: "Conversaciones guiadas", nota: "Sale del borrador: hay cambios que tus clientes todavía no ven.", lineas: [{ texto: "Tomar un pedido · encendida", estado: "ok" }] },
  ],
};

describe("ficha de configuración", () => {
  it("en la pestaña solo hay el aviso y una línea; el detalle no se ve hasta abrir el resumen", () => {
    render(<FichaDeConfiguracion ficha={CON_AVISO} />);
    expect(screen.getAllByText(/«Comprobar transferencia» está encendida/)).toHaveLength(1);
    expect(screen.getByText("Atiende en Chat web · Cobra con contra entrega")).toBeTruthy();
    expect(screen.queryByText("Con qué cobra")).toBeNull();
    expect(screen.queryByText("Tomar un pedido · encendida")).toBeNull();
  });

  it("sin nada que revisar queda solo la línea, sin lista de avisos", () => {
    render(<FichaDeConfiguracion ficha={{ ...CON_AVISO, revisar: [] }} />);
    expect(screen.queryByRole("note", { name: "Para revisar" })).toBeNull();
    expect(screen.getByText("Atiende en Chat web · Cobra con contra entrega")).toBeTruthy();
  });

  it("muestra hasta 3 avisos y dice cuántos más hay en el resumen completo", () => {
    const avisos = ["Uno.", "Dos.", "Tres.", "Cuatro.", "Cinco."];
    render(<FichaDeConfiguracion ficha={{ ...CON_AVISO, revisar: avisos }} />);
    expect(screen.getByText("Tres.")).toBeTruthy();
    expect(screen.queryByText("Cuatro.")).toBeNull();
    expect(screen.getByText("y 2 más en el resumen completo.")).toBeTruthy();
  });

  it("un solo aviso de más se dice en singular", () => {
    render(<FichaDeConfiguracion ficha={{ ...CON_AVISO, revisar: ["Uno.", "Dos.", "Tres.", "Cuatro."] }} />);
    expect(screen.getByText("y 1 más en el resumen completo.")).toBeTruthy();
  });

  it("«Ver resumen completo» abre el panel con todo el detalle y los avisos completos", () => {
    render(<FichaDeConfiguracion ficha={{ ...CON_AVISO, revisar: ["Uno.", "Dos.", "Tres.", "Cuatro."] }} />);
    fireEvent.click(screen.getByRole("button", { name: "Ver resumen completo" }));
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(screen.getByText("Con qué cobra")).toBeTruthy();
    expect(screen.getByText("Tomar un pedido · encendida")).toBeTruthy();
    expect(screen.getByText(/Sale del borrador/)).toBeTruthy();
    expect(screen.getAllByText("Cuatro.")).toHaveLength(1);
  });

  it("sin secciones no ofrece el resumen completo; sin nada que decir no pinta nada", () => {
    const { container, rerender } = render(<FichaDeConfiguracion ficha={{ ...CON_AVISO, secciones: [] }} />);
    expect(screen.queryByRole("button", { name: "Ver resumen completo" })).toBeNull();
    rerender(<FichaDeConfiguracion ficha={{ nombre: "Laura", resumen: { atiende: null, cobra: null }, revisar: [], secciones: [] }} />);
    expect(container.innerHTML).toBe("");
  });

  it("descarga el Markdown con el nombre del agente desde el panel", async () => {
    let contenido = "";
    const crear = vi.fn((blob: Blob) => {
      void blob.text().then((t) => (contenido = t));
      return "blob:ficha";
    });
    vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: crear, revokeObjectURL: vi.fn() }));
    const nombres: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      nombres.push(this.download);
    });
    render(<FichaDeConfiguracion ficha={CON_AVISO} puedeDescargar />);
    fireEvent.click(screen.getByRole("button", { name: "Ver resumen completo" }));
    fireEvent.click(screen.getByRole("button", { name: /Descargar como \.md/ }));
    expect(crear).toHaveBeenCalledTimes(1);
    expect(nombres).toEqual(["configuracion-laura.md"]);
    await vi.waitFor(() => expect(contenido).toContain("# Configuración de Laura"));
    expect(contenido).toContain("- ✓ Contra entrega · lo ofrece");
  });

  it("sin ser el dueño del negocio no ofrece descargar el .md", () => {
    render(<FichaDeConfiguracion ficha={CON_AVISO} />);
    fireEvent.click(screen.getByRole("button", { name: "Ver resumen completo" }));
    expect(screen.queryByRole("button", { name: /Descargar como \.md/ })).toBeNull();
  });

  it("cada línea dice su estado también sin ver el ícono y no tiene fallos graves de accesibilidad", async () => {
    const { baseElement } = render(<FichaDeConfiguracion ficha={CON_AVISO} />);
    fireEvent.click(screen.getByRole("button", { name: "Ver resumen completo" }));
    expect(screen.getByText("Sin activar:")).toBeTruthy();
    expect(await violacionesGraves(baseElement)).toEqual([]);
  });
});
