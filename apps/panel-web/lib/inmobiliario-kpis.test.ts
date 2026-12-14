import { describe, expect, it } from "vitest";

import { cifra, lineasDeDetalle, mesDesplazado, mesEnPalabras, tonoKpi, valorKpi, type KpiInmo } from "./inmobiliario-kpis";

describe("mesDesplazado", () => {
  it("cruza el año hacia atrás y hacia adelante", () => {
    expect(mesDesplazado("2026-01", -1)).toBe("2025-12");
    expect(mesDesplazado("2026-12", 1)).toBe("2027-01");
    expect(mesDesplazado("2026-10", 0)).toBe("2026-10");
  });
  it("rechaza lo que no es un mes", () => {
    expect(mesDesplazado("2026-13", 1)).toBeNull();
    expect(mesDesplazado("octubre", 1)).toBeNull();
  });
});

describe("valorKpi", () => {
  it("sin base muestra «—», no 0 %", () => {
    expect(valorKpi({ valor: null, unidad: "pct" })).toBe("—");
  });
  it("formatea porcentaje, cantidad y pesos", () => {
    expect(valorKpi({ valor: 33.3, unidad: "pct" })).toContain("33,3");
    expect(valorKpi({ valor: 3, unidad: "count" })).toBe("3");
    expect(valorKpi({ valor: 3000000, unidad: "money" })).toContain("3.000.000");
  });
});

describe("textos", () => {
  it("nombra el mes en español", () => {
    expect(mesEnPalabras("2026-10")).toBe("octubre de 2026");
  });
  it("una cifra ausente es «—»", () => {
    expect(cifra(null)).toBe("—");
    expect(cifra(36, " h")).toBe("36 h");
  });
  it("cada KPI del tablero tiene detalle y la mora en rojo solo si hay", () => {
    const k = (id: string, valor: number | null): KpiInmo => ({ id, nombre: id, valor, unidad: "pct", definicion: "x", detalle: {} });
    for (const id of ["consulta_visita", "busquedas_sin_resultado", "precision", "asistencia", "recaudo_a_tiempo", "mora", "captaciones"]) {
      expect(lineasDeDetalle(k(id, 1)).length).toBeGreaterThan(0);
    }
    expect(tonoKpi(k("mora", 5))).toBe("danger");
    expect(tonoKpi(k("mora", 0))).toBe("default");
    expect(tonoKpi(k("precision", 5))).toBe("default");
  });
});
