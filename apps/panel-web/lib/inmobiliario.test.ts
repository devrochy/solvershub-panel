import { describe, expect, it } from "vitest";

import { esExcel, etiqueta, filasACsv, mensajeDeError, precioEnPalabras, queryDe } from "@/lib/inmobiliario";

const cop = (n: number) => `$${n.toLocaleString("es-CO")}`;

describe("inmobiliario", () => {
  it("pone el precio que corresponde a la operación", () => {
    expect(precioEnPalabras({ operacion: "arriendo", canon_mensual: "1800000.00" }, cop)).toContain("/mes");
    expect(precioEnPalabras({ operacion: "venta", precio_venta: "300000000" }, cop)).not.toContain("/mes");
    expect(precioEnPalabras({ operacion: "venta_arriendo", precio_venta: "1", canon_mensual: "2" }, cop)).toContain(" · ");
    expect(precioEnPalabras({ operacion: "venta" }, cop)).toBe("Sin precio");
  });

  it("arma el query solo con lo que tiene valor", () => {
    expect(queryDe({})).toBe("");
    expect(queryDe({ q: "palogrande", estado: "publicado", sin_ubicacion: true, page: 2 })).toBe(
      "?q=palogrande&estado=publicado&sin_ubicacion=true&page=2",
    );
    expect(queryDe({ page: 1 })).toBe("");
  });

  it("convierte filas de Excel en CSV con comillas y sin filas vacías", () => {
    const csv = filasACsv([
      ["codigo", "titulo", "canon"],
      ["A-1", 'Casa "luz", Cable', 1800000],
      [null, "", "  "],
      ["A-2", null, new Date("2026-01-05T00:00:00Z")],
    ]);
    expect(csv).toBe('codigo,titulo,canon\nA-1,"Casa ""luz"", Cable",1800000\nA-2,,2026-01-05');
  });

  it("reconoce el tipo de archivo y da etiquetas legibles", () => {
    expect(esExcel(new File([""], "Inventario.XLSX"))).toBe(true);
    expect(esExcel(new File([""], "inventario.csv"))).toBe(false);
    expect(etiqueta("zona_bbq")).toBe("Zona bbq");
  });

  it("lee el mensaje de error de las dos formas del BFF", () => {
    expect(mensajeDeError({ error: "x" }, "d")).toBe("x");
    expect(mensajeDeError({ error: { code: "c", message: "m" } }, "d")).toBe("m");
    expect(mensajeDeError(null, "d")).toBe("d");
  });
});
