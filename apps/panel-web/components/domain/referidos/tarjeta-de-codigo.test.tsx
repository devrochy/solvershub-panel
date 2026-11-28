// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

import { ConfirmProvider } from "@/components/ui/confirm";

import { TarjetaDeCodigo } from "./tarjeta-de-codigo";

// Código, enlace y «regenerar» del owner (SPEC-55, HU-REF-11): compartir abre WhatsApp con el enlace y
// regenerar pide confirmación y reintenta con la misma Idempotency-Key hasta que sale bien.

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh, push: vi.fn(), replace: vi.fn() }) }));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("@/lib/toast-store", () => ({ toast }));

const ENLACE = "https://solvershub.site/?ref=K7M2P9QX";
const fetchMock = vi.fn();

const montar = (activo = true) =>
  render(
    <ConfirmProvider>
      <TarjetaDeCodigo codigo="K7M2P9QX" enlace={ENLACE} programaActivo={activo} />
    </ConfirmProvider>,
  );

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  refresh.mockClear();
  toast.success.mockClear();
  toast.error.mockClear();
});

describe("tarjeta del código de referido", () => {
  it("muestra el código y comparte por WhatsApp con el enlace", () => {
    montar();
    expect(screen.getByTestId("codigo-de-referido").textContent).toBe("K7M2P9QX");
    const compartir = screen.getByRole("link", { name: /Compartir por WhatsApp/ });
    expect(compartir.getAttribute("href")).toContain("https://wa.me/?text=");
    expect(decodeURIComponent(compartir.getAttribute("href") ?? "")).toContain(ENLACE);
    expect(compartir.getAttribute("rel")).toContain("noopener");
  });

  it("con el programa apagado lo dice, sin esconder el código", () => {
    montar(false);
    expect(screen.getByText(/en pausa por ahora/)).toBeTruthy();
    expect(screen.getByTestId("codigo-de-referido")).toBeTruthy();
  });

  it("cancelar la confirmación no regenera", async () => {
    montar();
    fireEvent.click(screen.getByRole("button", { name: "Regenerar código" }));
    fireEvent.click(await screen.findByRole("button", { name: "Cancelar" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("regenerar manda la clave y, si falla por red, el reintento usa la misma", async () => {
    fetchMock.mockRejectedValueOnce(new Error("red")).mockResolvedValueOnce(new Response("{}", { status: 200 }));
    montar();
    const pulsar = async () => {
      fireEvent.click(screen.getByRole("button", { name: "Regenerar código" }));
      fireEvent.click(await screen.findByRole("button", { name: "Regenerar código", hidden: false }).then(() => screen.getAllByRole("button", { name: "Regenerar código" }).at(-1) as HTMLElement));
    };
    await pulsar();
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    await pulsar();
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    const claves = fetchMock.mock.calls.map(([, init]) => (init as RequestInit & { headers: Record<string, string> }).headers["Idempotency-Key"]);
    expect(claves[0]).toBeTruthy();
    expect(claves[1]).toBe(claves[0]);
    await waitFor(() => expect(refresh).toHaveBeenCalled());
  });
});
