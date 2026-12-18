// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";

import { Toaster } from "./toaster";
import { getToasts, push, resetToasts, SALIDA_MS } from "@/lib/toast-store";

describe("Toaster (HU-UI-02)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    resetToasts();
  });
  afterEach(() => {
    act(() => resetToasts());
    vi.useRealTimers();
  });

  it("éxito se anuncia con role=status", () => {
    render(<Toaster />);
    act(() => push("success", "Guardado."));
    expect(screen.getByRole("status").textContent).toContain("Guardado.");
  });

  it("error se anuncia con role=alert", () => {
    render(<Toaster />);
    act(() => push("error", "No se pudo guardar."));
    expect(screen.getByRole("alert").textContent).toContain("No se pudo guardar.");
  });

  it("se puede cerrar a mano: sale con animación y luego se desmonta", () => {
    const { container } = render(<Toaster />);
    act(() => push("error", "Falló."));
    fireEvent.click(screen.getByRole("button", { name: "Cerrar aviso" }));
    expect(container.querySelector(".sh-toast[data-saliendo]")).not.toBeNull();
    act(() => vi.advanceTimersByTime(SALIDA_MS));
    expect(screen.queryByText("Falló.")).toBeNull();
  });

  it("la barra de tiempo usa la duración del aviso", () => {
    render(<Toaster />);
    act(() => push("error", "Falló."));
    const barra = screen.getByTestId("toast-tiempo");
    expect(barra.style.getPropertyValue("--sh-toast-duracion")).toBe("8000ms");
  });

  it("el más nuevo aparece arriba", () => {
    render(<Toaster />);
    act(() => {
      push("success", "Primero.");
      push("success", "Segundo.");
    });
    const textos = screen.getAllByRole("status").map((n) => n.textContent);
    expect(textos).toEqual(["Segundo.", "Primero."]);
  });

  it("hover pausa el cierre y salir del hover lo retoma", () => {
    render(<Toaster />);
    act(() => push("success", "Guardado."));
    const tarjeta = screen.getByRole("status");
    act(() => vi.advanceTimersByTime(4_000));
    fireEvent.mouseEnter(tarjeta);
    act(() => vi.advanceTimersByTime(20_000));
    expect(getToasts()).toHaveLength(1);
    fireEvent.mouseLeave(tarjeta);
    act(() => vi.advanceTimersByTime(1_000));
    expect(getToasts()).toHaveLength(0);
  });

  it("con foco dentro sigue en pausa aunque se vaya el mouse", () => {
    render(<Toaster />);
    act(() => push("success", "Guardado."));
    const tarjeta = screen.getByRole("status");
    fireEvent.mouseEnter(tarjeta);
    fireEvent.focus(screen.getByRole("button", { name: "Cerrar aviso" }));
    fireEvent.mouseLeave(tarjeta);
    act(() => vi.advanceTimersByTime(20_000));
    expect(getToasts()).toHaveLength(1);
  });
});
