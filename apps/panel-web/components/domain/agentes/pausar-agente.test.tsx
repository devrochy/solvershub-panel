// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";

import { FeedbackProviders } from "@/components/ui/providers";
import { unicoEspecialistaEn } from "@/lib/agentes-ficha";
import type { ConnectionsConsole } from "@/lib/api/types";
import { consolaConexiones } from "@/lib/testing/fixtures";

import { PausarAgente } from "./pausar-agente";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

const montar = (props: Partial<Parameters<typeof PausarAgente>[0]> = {}) =>
  render(
    <FeedbackProviders>
      <PausarAgente agenteId="a1" nombre="Ventas" pausado={false} {...props} />
    </FeedbackProviders>,
  );

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("PausarAgente", () => {
  it("si es el único que atiende, Pausar sale desactivado y dice por qué", () => {
    montar({ unicoEn: "WhatsApp" });
    const boton = screen.getByRole("button", { name: "Pausar" });
    expect(boton).toHaveProperty("disabled", true);
    expect(document.getElementById(boton.getAttribute("aria-describedby")!)?.textContent).toMatch(/único agente que atiende en «WhatsApp»/);
  });

  it("Reanudar nunca se bloquea", () => {
    montar({ unicoEn: "WhatsApp", pausado: true });
    expect(screen.getByRole("button", { name: "Reanudar" })).toHaveProperty("disabled", false);
  });

  it("el 409 del agente por defecto deja el motivo a la vista y el botón desactivado", async () => {
    const error = "«Ventas» atiende por defecto en «WhatsApp» (versión 13).";
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ error, code: "agent_is_default" }), { status: 409 })));
    montar();
    fireEvent.click(screen.getByRole("button", { name: "Pausar" }));
    fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Pausar" }));
    expect((await screen.findAllByText(error)).length).toBeGreaterThan(0);
    const boton = screen.getByRole("button", { name: "Pausar" });
    expect(boton).toHaveProperty("disabled", true);
    expect(document.getElementById(boton.getAttribute("aria-describedby")!)?.textContent).toBe(error);
  });
});

describe("unicoEspecialistaEn", () => {
  const agente = (id: string, release_version: number | null, is_default = false) => ({ agent_id: id, role: "specialist", release_version, is_default });
  const consola = (agents: unknown[], activa = true) =>
    [{ ...consolaConexiones.items[0], label: "WhatsApp", agents, active_release: activa ? { id: "r", number: 1, created_at: "" } : null }] as unknown as ConnectionsConsole["items"];

  it("solo lo afirma con un único especialista publicado", () => {
    expect(unicoEspecialistaEn(consola([agente("a1", 2), agente("a2", null)]), "a1")).toBe("WhatsApp");
    // Con varios, el «por defecto» es el del borrador: puede no ser el publicado.
    expect(unicoEspecialistaEn(consola([agente("a1", 2, true), agente("a2", 1)]), "a1")).toBeNull();
    expect(unicoEspecialistaEn(consola([agente("a1", 2)], false), "a1")).toBeNull();
  });
});
