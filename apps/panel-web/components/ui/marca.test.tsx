import { afterEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Marca } from "./marca";

const html = (pieza: Parameters<typeof Marca>[0]["pieza"], sobreOscuro = false) =>
  renderToStaticMarkup(<Marca pieza={pieza} sobreOscuro={sobreOscuro} />);

describe("Marca en temporada navideña", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("fuera de temporada usa siempre el logo oficial", () => {
    vi.stubEnv("NEXT_PUBLIC_XMAS_DOODLE", "off");
    expect(html("logo-vertical")).toContain('src="/marca/logo-vertical-tema-oscuro.svg"');
    expect(html("horizontal-simple")).toContain('src="/marca/horizontal-simple-tema-claro.svg"');
  });

  it("en temporada cambia el vertical, el isotipo y los horizontales, en los dos temas", () => {
    vi.stubEnv("NEXT_PUBLIC_XMAS_DOODLE", "on");
    for (const pieza of ["logo-vertical", "isotipo", "horizontal", "horizontal-simple"] as const) {
      const m = html(pieza);
      expect(m).toContain(`src="/marca/navidad/${pieza}-tema-oscuro.svg"`);
      expect(m).toContain(`src="/marca/navidad/${pieza}-tema-claro.svg"`);
    }
  });

  it("en temporada deja intactas las piezas sin versión navideña", () => {
    vi.stubEnv("NEXT_PUBLIC_XMAS_DOODLE", "on");
    for (const pieza of ["wordmark", "logo"] as const) expect(html(pieza)).not.toContain("/navidad/");
  });

  it("sobre superficie oscura usa solo la tinta oscura, también en temporada", () => {
    vi.stubEnv("NEXT_PUBLIC_XMAS_DOODLE", "on");
    const m = html("logo-vertical", true);
    expect(m).toContain("/marca/navidad/logo-vertical-tema-oscuro.svg");
    expect(m).not.toContain("tema-claro");
  });
});
