import { describe, expect, it } from "vitest";

import { colorDeTrayecto, comparacionConLoReal, paradasDelPlan, trayectosDelPlan } from "./mapa-ruta";

const clientes = [
  { id: "a", cliente: "Ana", lat: 4.6, lng: -74.08 },
  { id: "b", cliente: "Beto", lat: 4.61, lng: -74.08 },
  { id: "c", cliente: "Cami", lat: null, lng: null },
  { id: "d", cliente: "Dani", lat: 4.7, lng: -74.1 },
];

describe("paradasDelPlan", () => {
  it("numera de corrido entre trayectos y omite lo que no tiene ubicación", () => {
    const paradas = paradasDelPlan([["a", "c", "b"], ["d"]], clientes);
    expect(paradas.map((p) => [p.id, p.orden, p.trayecto])).toEqual([
      ["a", 1, 0],
      ["b", 2, 0],
      ["d", 3, 1],
    ]);
  });
  it("ignora ids que ya no existen", () => {
    expect(paradasDelPlan([["x"]], clientes)).toEqual([]);
  });
});

describe("trayectosDelPlan", () => {
  it("usa los trayectos y, si faltan, el orden como uno solo", () => {
    expect(trayectosDelPlan({ orden: ["a", "b"], trayectos: [["a"], ["b"]] })).toEqual([["a"], ["b"]]);
    expect(trayectosDelPlan({ orden: ["a", "b"] })).toEqual([["a", "b"]]);
    expect(trayectosDelPlan({ orden: [], trayectos: [] })).toEqual([]);
    expect(trayectosDelPlan(null)).toEqual([]);
  });
});

describe("colorDeTrayecto", () => {
  it("da la vuelta cuando hay más trayectos que colores", () => {
    expect(colorDeTrayecto(0)).toBe(colorDeTrayecto(7));
    expect(colorDeTrayecto(0)).not.toBe(colorDeTrayecto(1));
  });
});

describe("comparacionConLoReal", () => {
  it("compara km reales con los planificados", () => {
    expect(comparacionConLoReal(8, 9.2)).toBe("Recorrió 9,2 km de 8 km planificados (+15 %).");
    expect(comparacionConLoReal(10, 8)).toContain("(-20 %)");
  });
  it("sin recorrido real o sin plan no dice nada", () => {
    expect(comparacionConLoReal(8, null)).toBeNull();
    expect(comparacionConLoReal(0, 5)).toBeNull();
  });
});
