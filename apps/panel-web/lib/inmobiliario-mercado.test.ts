import { describe, expect, it } from "vitest";

import { dias, m2, mesCorto, seriesDelGrafico, variacion, type GrupoMercado } from "./inmobiliario-mercado";

const grupo = (zona: string, n: number, serie: (number | null)[]): GrupoMercado => ({
  zona,
  operacion: "venta",
  tipo: "apartamento",
  n_inmuebles: n,
  mediana_m2: 4_000_000,
  dias_mercado_mediana: 30,
  n_cierres: 0,
  mediana_cierre_m2: null,
  dias_hasta_cierre_mediana: null,
  variacion_mensual_pct: null,
  tendencia: serie.map((v, i) => ({ mes: `2026-0${i + 1}`, n_publicados: v === null ? 0 : 1, mediana_publicado_m2: v, n_cierres: 0, mediana_cierre_m2: null })),
});

describe("formatos de Mercado", () => {
  it("sin dato muestra «—», no cero", () => {
    expect(m2(null)).toBe("—");
    expect(dias(undefined)).toBe("—");
    expect(variacion(null)).toBe("—");
  });
  it("la variación lleva signo", () => {
    expect(variacion(3.5)).toBe("+3,5 %");
    expect(variacion(-2)).toBe("−2 %");
    expect(variacion(0)).toBe("0 %");
  });
  it("el mes corto cruza el año y tolera lo que no es mes", () => {
    expect(mesCorto("2026-10")).toMatch(/^oct\.? 26$|^oct 26$/);
    expect(mesCorto("raro")).toBe("raro");
  });
});

describe("seriesDelGrafico", () => {
  it("toma los 4 grupos con más inmuebles y deja fuera a los que no tienen serie", () => {
    const grupos = [grupo("A", 5, [1, 2]), grupo("B", 9, [1, 2]), grupo("C", 1, [null, null]), grupo("D", 3, [1, null]), grupo("E", 2, [1, 1]), grupo("F", 7, [1, 1])];
    const { series, data } = seriesDelGrafico(grupos, ["2026-01", "2026-02"]);
    expect(series.map((s) => s.label)).toEqual(["B · apartamento", "F · apartamento", "A · apartamento", "D · apartamento"]);
    expect(data).toHaveLength(2);
    expect(data[1].values["venta|D|apartamento"]).toBeNull();
  });
});
