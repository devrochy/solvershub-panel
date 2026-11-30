import { describe, expect, it } from "vitest";

import { resumenDeCheckins, textoDeDistancia } from "./checkins";

describe("textoDeDistancia", () => {
  it("usa metros por debajo de 1 km y km desde ahí", () => {
    expect(textoDeDistancia(42.4)).toBe("42 m");
    expect(textoDeDistancia(1112)).toBe("1,1 km");
    expect(textoDeDistancia(null)).toBe("—");
  });
});

describe("resumenDeCheckins", () => {
  it("sin visitas lo dice", () => {
    expect(resumenDeCheckins({ fuera_de_zona: 0, sin_posicion: 0, total: 0, radio_m: 150 })).toBe(
      "Sin visitas en los últimos 30 días.",
    );
  });
  it("cuenta fuera de zona y sin posición", () => {
    expect(resumenDeCheckins({ fuera_de_zona: 1, sin_posicion: 2, total: 9, radio_m: 150 })).toBe(
      "1 visita fuera de zona · de 9 en 30 días · radio de 150 m · 2 sin posición",
    );
    expect(resumenDeCheckins({ fuera_de_zona: 0, sin_posicion: 0, total: 4, radio_m: 300 })).toContain(
      "Ninguna visita fuera de zona",
    );
  });
});
