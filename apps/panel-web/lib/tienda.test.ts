import { describe, expect, it } from "vitest";

import { cambiarCampo, coloresPropuestos, erroresPorCampo, hayCambios, leerCampo, mover, paraGuardar, parteDelError, tiendaInicial, type Bloque, type Config } from "@/lib/tienda";
import { conTextos } from "@/lib/testing/textos";

const COMPLETA: Config = conTextos(() => ({
  ...tiendaInicial("Café Alba"),
  buscadores: { titulo: "Café Alba" },
  bloques: [
    { tipo: "destacados", visible: true, producto_ids: ["11111111-1111-4111-8111-111111111111"], titulo: "" },
    { tipo: "portada", visible: true, titulo: "", texto: "  ", boton: { texto: " ", destino: "catalogo" } },
  ] as Config["bloques"],
}));

describe("tienda (HU-TDA-11)", () => {
  it("guarda la configuración completa y manda `null` donde se dejó en blanco, salvo lo obligatorio", () => {
    const g = paraGuardar(COMPLETA);
    expect(g.buscadores).toEqual({ titulo: "Café Alba" });
    expect(g.bloques[0]).toMatchObject({ producto_ids: ["11111111-1111-4111-8111-111111111111"], titulo: null });
    expect(g.bloques[1]).toMatchObject({ titulo: "", texto: null, boton: null });
  });

  it("borrar un texto que no estaba no cuenta como cambio", () => {
    const c = tiendaInicial("Alba");
    expect(hayCambios({ ...c, marca: { ...c.marca, eslogan: null } }, { ...c, marca: { ...c.marca, eslogan: "" } })).toBe(false);
    expect(hayCambios(c, { ...c, marca: { nombre: "Otra" } })).toBe(true);
  });

  it("la tienda inicial recorta el nombre y nunca queda sin él", () => {
    expect(tiendaInicial("x".repeat(90)).marca.nombre).toHaveLength(60);
    expect(tiendaInicial("  ").marca.nombre).toBe("Mi tienda");
  });

  it("lee y cambia los campos de una sección, incluido el botón de la portada", () => {
    const portada: Bloque = { tipo: "portada", visible: true, titulo: "Hola" };
    const con = cambiarCampo(portada, "boton.texto", "Ver");
    expect(leerCampo(con, "boton.texto")).toBe("Ver");
    expect(leerCampo(con, "boton.destino")).toBe("catalogo");
    expect(cambiarCampo({ tipo: "cuadricula", visible: true, columnas: 3 }, "columnas", "4")).toMatchObject({ columnas: 4 });
  });

  it("mueve una sección de lugar", () => {
    expect(mover(["a", "b", "c"], 2, 0)).toEqual(["c", "a", "b"]);
  });

  it("lleva cada error a su campo y a su parte", () => {
    const e = erroresPorCampo({ "config.bloques.1.preguntas.preguntas.0.pregunta": "Mínimo 1.", "config.marca.nombre": "Mínimo 1." });
    expect(e).toEqual({ "bloques.1.preguntas.0.pregunta": "Mínimo 1.", "marca.nombre": "Mínimo 1." });
    expect(parteDelError(e)).toBe("secciones");
    expect(parteDelError({ "politicas.envios": "x" })).toBe("ajustes");
    expect(parteDelError({})).toBeNull();
  });

  it("propone el color que sí se lee", () => {
    expect(coloresPropuestos({ colores: [{ campo: "config.tema.colores.texto", propuesto: "#111111" }, { campo: "config.tema.colores.acento", propuesto: null }] })).toEqual({ texto: "#111111" });
    expect(coloresPropuestos(null)).toEqual({});
  });
});
