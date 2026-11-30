import { describe, expect, it } from "vitest";

import { entraEnLaRuta, ETIQUETA_GEO, mensajeDeRuta } from "./ubicacion";

describe("ubicación de clientes de cobranza", () => {
  it("tiene etiqueta para cada estado del backend", () => {
    for (const estado of ["sin_direccion", "pendiente", "ubicado", "sin_ubicar", "manual"]) {
      expect(ETIQUETA_GEO[estado]).toBeTruthy();
    }
  });

  it("solo los ubicados o fijados a mano entran en la ruta", () => {
    expect(entraEnLaRuta("ubicado")).toBe(true);
    expect(entraEnLaRuta("manual")).toBe(true);
    expect(entraEnLaRuta("sin_ubicar")).toBe(false);
    expect(entraEnLaRuta("pendiente")).toBe(false);
    expect(entraEnLaRuta(undefined)).toBe(false);
  });
});

describe("mensajeDeRuta", () => {
  it("sin clientes ubicados avisa y no es un error", () => {
    const m = mensajeDeRuta({ orden: [], sin_ubicar: ["a", "b"] });
    expect(m.exito).toBeUndefined();
    expect(m.aviso).toContain("2 clientes sin ubicación");
  });

  it("sin nada por visitar lo dice", () => {
    expect(mensajeDeRuta({ orden: [] }).aviso).toContain("No hay clientes por visitar");
  });

  it("con ruta informa km y minutos y los que quedaron fuera", () => {
    const m = mensajeDeRuta({ orden: ["a"], distancia_km: 3.2, tiempo_min: 25, sin_ubicar: ["z"] });
    expect(m.exito).toContain("3.2 km · 25 min");
    expect(m.exito).toContain("1 cliente sin ubicación");
  });
});
