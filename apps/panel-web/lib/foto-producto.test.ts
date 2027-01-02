import { describe, expect, it } from "vitest";

import { FOTO_URL_MAX, esFotoValida, fotoGrande, fotoMini } from "./foto-producto";

describe("esFotoValida", () => {
  it("acepta un link https", () => {
    expect(esFotoValida("https://cdn.tienda.com/casco.jpg")).toBe(true);
    expect(esFotoValida("  HTTPS://cdn.tienda.com/casco.jpg ")).toBe(true);
  });

  it("rechaza lo que la API rechaza", () => {
    for (const url of [
      "http://cdn.tienda.com/casco.jpg",
      "javascript:alert(1)",
      "cdn.tienda.com/casco.jpg",
      "https://",
      "https://cdn.tienda.com/mi casco.jpg",
      `https://x.com/${"a".repeat(FOTO_URL_MAX)}`,
    ]) {
      expect(esFotoValida(url)).toBe(false);
    }
  });
});

describe("versiones livianas (HU-CRM-30)", () => {
  it("usa la versión de cada tamaño", () => {
    const p = { image_url: "https://x/o", image_url_mini: "https://x/m", image_url_grande: "https://x/g" };
    expect([fotoMini(p), fotoGrande(p)]).toEqual(["https://x/m", "https://x/g"]);
  });

  it("cae a la original si la API no trae versiones", () => {
    expect([fotoMini({ image_url: "https://x/o" }), fotoGrande({ image_url: "https://x/o", image_url_grande: null })]).toEqual(["https://x/o", "https://x/o"]);
    expect(fotoMini({})).toBeUndefined();
  });
});
