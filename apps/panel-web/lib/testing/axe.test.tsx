// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";

import { violacionesGraves } from "./axe";

afterEach(cleanup);

// El gate de accesibilidad solo vale si de verdad detecta problemas.
describe("violacionesGraves", () => {
  it("detecta un botón sin nombre accesible", async () => {
    const { container } = render(
      <button type="button">
        <svg aria-hidden="true" />
      </button>,
    );
    expect((await violacionesGraves(container)).join("\n")).toMatch(/button-name/);
  });

  it("detecta una imagen sin texto alternativo", async () => {
    // La imagen sin alt es el caso que se quiere detectar.
    // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
    const { container } = render(<img src="/logo.png" />);
    expect((await violacionesGraves(container)).join("\n")).toMatch(/image-alt/);
  });

  it("no reporta nada en un formulario bien etiquetado", async () => {
    const { container } = render(
      <form>
        <label htmlFor="correo">Correo</label>
        <input id="correo" type="email" />
        <button type="submit">Guardar</button>
      </form>,
    );
    expect(await violacionesGraves(container)).toEqual([]);
  });
});

// Si un test se corta con su corrida de axe viva, el siguiente no debe caer con «Axe is already running».
describe("violacionesGraves: una corrida a la vez", () => {
  it("encola las revisiones solapadas en vez de chocar", async () => {
    // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
    const { container } = render(<img src="/logo.png" />);
    const [a, b] = await Promise.all([violacionesGraves(container), violacionesGraves(container)]);
    expect(a.join("\n")).toMatch(/image-alt/);
    expect(b).toEqual(a);
  });

  it("una revisión que falla no bloquea las siguientes", async () => {
    // eslint-disable-next-line @next/next/no-img-element
    const { container } = render(<img src="/logo.png" alt="" />);
    const fallida = violacionesGraves(container, {
      preparar: () => {
        throw new Error("preparar falló");
      },
    });
    const siguiente = violacionesGraves(container);
    await expect(fallida).rejects.toThrow("preparar falló");
    await expect(siguiente).resolves.toEqual([]);
  });

  it("`preparar` corre en su turno, cuando terminó la revisión anterior", async () => {
    // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
    const { container } = render(<img src="/logo.png" />);
    const primera = violacionesGraves(container);
    const segunda = violacionesGraves(container, {
      preparar: () => container.querySelector("img")?.setAttribute("alt", "Logo"),
    });
    expect((await primera).join("\n")).toMatch(/image-alt/);
    expect(await segunda).toEqual([]);
  });
});
