// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

import { ShellProvider } from "@/components/shell/shell-context";

import type { EstadoModulo } from "@/lib/shell/modulos";

import { GuardiaDeModulo } from "./guardia-de-modulo";

let ruta = "/commerce/orders";
vi.mock("next/navigation", () => ({
  usePathname: () => ruta,
  useRouter: () => ({ refresh: vi.fn() }),
}));

afterEach(() => {
  cleanup();
  ruta = "/commerce/orders";
});

const PACKS = { pack_commerce: { enabled: true } };

function montar(modulos: Record<string, EstadoModulo>, packs = PACKS) {
  return render(
    <ShellProvider permisos={{}} modulos={modulos}>
      <GuardiaDeModulo packs={packs}>
        <p>Contenido del módulo</p>
      </GuardiaDeModulo>
    </ShellProvider>,
  );
}

describe("GuardiaDeModulo", () => {
  it("con el módulo habilitado deja pasar el contenido", () => {
    montar({ pack_commerce: "habilitado" });
    expect(screen.getByText("Contenido del módulo")).toBeTruthy();
  });

  it("sin agente (plan) bloquea el contenido y ofrece mejorar el plan", () => {
    montar({ pack_commerce: "plan" });
    expect(screen.queryByText("Contenido del módulo")).toBeNull();
    expect(screen.getByRole("heading", { name: "Ventas no está en tu plan" })).toBeTruthy();
    const enlace = screen.getByRole("link", { name: "Mejorar mi plan" });
    expect(enlace.getAttribute("href")).toBe("/plan?ver=planes");
    expect(screen.getByRole("link", { name: "Volver al Resumen" }).getAttribute("href")).toBe("/dashboard");
  });

  it.each([
    ["publicar", "Publica tu agente de Ventas", "Ir a Agentes", "/agents"],
    ["crear", "Crea tu agente de Ventas", "Crear agente", "/agents/new"],
  ] as const)("con cupo (%s) lleva a resolverlo y no habla de mejorar el plan", (estado, titulo, accion, href) => {
    montar({ pack_commerce: estado });
    expect(screen.queryByText("Contenido del módulo")).toBeNull();
    expect(screen.getByRole("heading", { name: titulo })).toBeTruthy();
    expect(screen.getByRole("link", { name: accion }).getAttribute("href")).toBe(href);
    expect(screen.queryByText(/mejor/i)).toBeNull();
  });

  it("con la habilidad sin instalar bloquea y lleva a Agentes, sin botón de activar", () => {
    montar({ pack_commerce: "pack" });
    expect(screen.queryByText("Contenido del módulo")).toBeNull();
    expect(screen.getByRole("heading", { name: "Ventas está apagado" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Ir a Agentes" }).getAttribute("href")).toBe("/agents");
    expect(screen.queryByRole("button", { name: /Habilitar/ })).toBeNull();
  });

  it("una ruta sin pack (Resumen) no se bloquea", () => {
    ruta = "/dashboard";
    montar({ pack_commerce: "plan" });
    expect(screen.getByText("Contenido del módulo")).toBeTruthy();
  });

  it("sin estado de agentes cae al estado del pack", () => {
    montar({}, { pack_commerce: { enabled: true } });
    expect(screen.getByText("Contenido del módulo")).toBeTruthy();
  });
});
