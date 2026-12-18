import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  dismiss,
  getToasts,
  getToastsVisibles,
  pauseAutoDismiss,
  push,
  resetToasts,
  resumeAutoDismiss,
  SALIDA_MS,
} from "./toast-store";

describe("toast-store (HU-UI-02)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    resetToasts();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("éxito se cierra solo a los 5 s", () => {
    push("success", "Guardado.");
    expect(getToasts()).toHaveLength(1);
    vi.advanceTimersByTime(4_999);
    expect(getToasts()).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(getToasts()).toHaveLength(0);
  });

  it("error se cierra solo a los 8 s", () => {
    push("error", "Falló.");
    vi.advanceTimersByTime(7_999);
    expect(getToasts()).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(getToasts()).toHaveLength(0);
  });

  it("cada aviso visible lleva su duración para la barra de tiempo", () => {
    push("success", "Guardado.");
    push("error", "Falló.");
    expect(getToastsVisibles().map((t) => t.duracionMs)).toEqual([5_000, 8_000]);
  });

  it("al cerrarse sale con animación y luego desaparece del todo", () => {
    const id = push("error", "Falló.");
    dismiss(id);
    expect(getToasts()).toHaveLength(0);
    expect(getToastsVisibles()).toEqual([expect.objectContaining({ id, saliendo: true })]);
    vi.advanceTimersByTime(SALIDA_MS);
    expect(getToastsVisibles()).toHaveLength(0);
  });

  it("cerrar dos veces no reinicia la salida", () => {
    const id = push("success", "Guardado.");
    dismiss(id);
    vi.advanceTimersByTime(SALIDA_MS - 10);
    dismiss(id);
    vi.advanceTimersByTime(10);
    expect(getToastsVisibles()).toHaveLength(0);
  });

  it("pausa con hover y retoma con el tiempo que le quedaba", () => {
    const id = push("success", "Guardado.");
    vi.advanceTimersByTime(3_000);
    pauseAutoDismiss(id);
    vi.advanceTimersByTime(30_000);
    expect(getToasts()).toHaveLength(1);
    resumeAutoDismiss(id);
    vi.advanceTimersByTime(1_999);
    expect(getToasts()).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(getToasts()).toHaveLength(0);
  });

  it("pausar o retomar dos veces no altera el tiempo", () => {
    const id = push("error", "Falló.");
    vi.advanceTimersByTime(2_000);
    pauseAutoDismiss(id);
    pauseAutoDismiss(id);
    resumeAutoDismiss(id);
    resumeAutoDismiss(id);
    vi.advanceTimersByTime(5_999);
    expect(getToasts()).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(getToasts()).toHaveLength(0);
  });

  it("la instantánea no cambia de referencia si nada cambió", () => {
    push("success", "Guardado.");
    expect(getToastsVisibles()).toBe(getToastsVisibles());
    expect(getToasts()).toBe(getToasts());
  });
});
