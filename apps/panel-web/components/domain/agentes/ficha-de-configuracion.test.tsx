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
  revisar: ["«Comprobar transferencia» está encendida, pero Laura no ofrece transferencia."],
  secciones: [
    { id: "cobra", titulo: "Con qué cobra", lineas: [{ texto: "Contra entrega · lo ofrece", estado: "ok" }, { texto: "Transferencia · no lo ofrece", estado: "info" }] },
    { id: "conversaciones", titulo: "Conversaciones guiadas", nota: "Sale del borrador: hay cambios que tus clientes todavía no ven.", lineas: [{ texto: "Tomar un pedido · encendida", estado: "ok" }] },
  ],
};

describe("ficha de configuración", () => {
  it("dice cuántas cosas hay para revisar y las muestra arriba, una vez", () => {
    render(<FichaDeConfiguracion ficha={CON_AVISO} />);
    expect(screen.getByText("Cómo está configurado Laura")).toBeTruthy();
    expect(screen.getByText("1 cosa para revisar.")).toBeTruthy();
    expect(screen.getAllByText(/«Comprobar transferencia» está encendida/)).toHaveLength(1);
    expect(screen.getByText("Con qué cobra")).toBeTruthy();
    expect(screen.getByText(/Sale del borrador/)).toBeTruthy();
  });

  it("sin nada que revisar dice que todo concuerda y no pone la lista de avisos", () => {
    render(<FichaDeConfiguracion ficha={{ ...CON_AVISO, revisar: [] }} />);
    expect(screen.getByText("Todo concuerda.")).toBeTruthy();
    expect(screen.queryByRole("note", { name: "Para revisar" })).toBeNull();
  });

  it("sin secciones no pinta nada", () => {
    const { container } = render(<FichaDeConfiguracion ficha={{ nombre: "Laura", revisar: [], secciones: [] }} />);
    expect(container.innerHTML).toBe("");
  });

  it("descarga el Markdown con el nombre del agente", async () => {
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
    render(<FichaDeConfiguracion ficha={CON_AVISO} />);
    fireEvent.click(screen.getByRole("button", { name: /Descargar como \.md/ }));
    expect(crear).toHaveBeenCalledTimes(1);
    expect(nombres).toEqual(["configuracion-laura.md"]);
    await vi.waitFor(() => expect(contenido).toContain("# Configuración de Laura"));
    expect(contenido).toContain("- ✓ Contra entrega · lo ofrece");
  });

  it("cada línea dice su estado también sin ver el ícono y no tiene fallos graves de accesibilidad", async () => {
    const { container } = render(<FichaDeConfiguracion ficha={CON_AVISO} />);
    expect(screen.getByText("Sin activar:")).toBeTruthy();
    expect(await violacionesGraves(container)).toEqual([]);
  });
});
