// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

import { CoordinadorEnLaLista } from "@/components/domain/agentes/coordinador-en-la-lista";

afterEach(cleanup);

describe("CoordinadorEnLaLista", () => {
  it("lleva a sus opciones, que son su ficha (A-28)", () => {
    render(<CoordinadorEnLaLista id="c1" nombre="Coordinador" puedeEditar />);
    expect(screen.getByRole("link", { name: /Coordinador/ }).getAttribute("href")).toBe("/agents/c1/customize");
    expect(screen.getByRole("link", { name: "Personalizar" }).getAttribute("href")).toBe("/agents/c1/customize");
  });

  it("sin permiso de edición no ofrece Personalizar", () => {
    render(<CoordinadorEnLaLista id="c1" nombre="Coordinador" puedeEditar={false} />);
    expect(screen.queryByRole("link", { name: "Personalizar" })).toBeNull();
  });
});
