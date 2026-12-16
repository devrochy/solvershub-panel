// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

import { BotonPersonalizar } from "@/components/domain/agentes/personalizar-agente";
import { pasoDesdeParametro } from "@/lib/agentes-editor";
import { queryParaRedirigir, rutaDePersonalizar } from "@/lib/rutas-de-agente";
import { violacionesGraves } from "@/lib/testing/axe";

// HU-AOS-80 (D-SPEC-47-3): «Personalizar», ruta canónica y redirect de /editar.

const redirect = vi.fn();
vi.mock("next/navigation", () => ({ redirect: (url: string) => redirect(url) }));

const AGENTE = "a-1";

afterEach(() => {
  cleanup();
  redirect.mockReset();
});

describe("rutas de Personalizar", () => {
  it("la ruta canónica conserva el paso y el modo", () => {
    expect(rutaDePersonalizar("a")).toBe("/agentes/a/personalizar");
    expect(rutaDePersonalizar("a", { paso: "publicar", modo: undefined })).toBe("/agentes/a/personalizar?paso=publicar");
  });

  it("`?paso=datos-cliente` abre el paso propio de Datos del cliente (HU-AOS-85)", () => {
    const ruta = rutaDePersonalizar("a", { paso: "datos-cliente" });
    expect(ruta).toBe("/agentes/a/personalizar?paso=datos-cliente");
    expect(pasoDesdeParametro(new URL(ruta, "http://panel.test").searchParams.get("paso") ?? undefined)).toBe("datos-cliente");
    // El id del editor de antes también llega al paso nuevo, no a Habilidades.
    expect(pasoDesdeParametro("datos")).toBe("datos-cliente");
  });

  it("/editar redirige a /personalizar con la misma query", async () => {
    const Pagina = (await import("@/app/(app)/agentes/[id]/editar/page")).default;
    await Pagina({
      params: Promise.resolve({ id: "a-9" }),
      searchParams: Promise.resolve({ paso: "publicar", modo: ["crear", "x"], vacio: "" }),
    });
    expect(redirect).toHaveBeenCalledWith("/agentes/a-9/personalizar?paso=publicar&modo=crear");
    expect(queryParaRedirigir({ tab: "sabe" })).toEqual({ tab: "sabe" });
  });
});

describe("botón Personalizar", () => {
  it("dice Personalizar, abre la ruta canónica y no lleva aviso de novedad", async () => {
    const { container } = render(<BotonPersonalizar agenteId={AGENTE} />);
    const enlace = screen.getByRole("link", { name: "Personalizar" });
    expect(enlace.getAttribute("href")).toBe("/agentes/a-1/personalizar");
    expect(enlace.hasAttribute("aria-describedby")).toBe(false);
    expect(screen.queryByTestId("punto-de-novedad")).toBeNull();
    expect(await violacionesGraves(container)).toEqual([]);
  });
});
