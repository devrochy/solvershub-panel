import { describe, expect, it } from "vitest";

import {
  enElMapa,
  haceCuanto,
  iniciales,
  ordenarEquipo,
  resumenDelEquipo,
  type GestorEnCampo,
} from "./en-campo";

const AHORA = new Date("2026-12-18T18:00:00Z");

function gestor(nombre: string, estado: GestorEnCampo["estado"], extra: Partial<GestorEnCampo> = {}): GestorEnCampo {
  const conPosicion = estado !== "sin_jornada";
  return {
    gestor_id: nombre,
    nombre,
    estado,
    cartera_id: conPosicion ? "c1" : null,
    cartera_nombre: conPosicion ? "Cartera Manizales" : null,
    lat: conPosicion ? 5.06 : null,
    lng: conPosicion ? -75.47 : null,
    reportado_en: conPosicion ? "2026-12-18T17:59:40Z" : null,
    ...extra,
  };
}

describe("gestores en campo", () => {
  it("al mapa van los que tienen jornada abierta y posición", () => {
    const equipo = [
      gestor("Ana", "en_linea"),
      gestor("Beto", "sin_senal"),
      gestor("Caro", "sin_jornada"),
      gestor("Dani", "sin_jornada", { lat: 5, lng: -75 }), // cerró: aunque traiga posición, no va
    ];
    expect(enElMapa(equipo).map((g) => g.nombre)).toEqual(["Ana", "Beto"]);
  });

  it("ordena en línea, sin señal y sin jornada; dentro, por nombre", () => {
    const equipo = [gestor("Zoe", "sin_jornada"), gestor("Luis", "sin_senal"), gestor("Beto", "en_linea"), gestor("Ana", "en_linea")];
    expect(ordenarEquipo(equipo).map((g) => g.nombre)).toEqual(["Ana", "Beto", "Luis", "Zoe"]);
  });

  it("resume el equipo omitiendo los grupos vacíos", () => {
    expect(resumenDelEquipo([gestor("Ana", "en_linea"), gestor("Beto", "en_linea"), gestor("Caro", "sin_jornada")])).toBe(
      "2 en línea · 1 sin jornada",
    );
    expect(resumenDelEquipo([])).toBe("Sin gestores activos");
  });

  it("dice hace cuánto reportó", () => {
    expect(haceCuanto(null, AHORA)).toBeNull();
    expect(haceCuanto("2026-12-18T17:59:40Z", AHORA)).toBe("hace un momento");
    expect(haceCuanto("2026-12-18T17:52:10Z", AHORA)).toBe("hace 7 min");
    expect(haceCuanto("2026-12-18T15:55:00Z", AHORA)).toBe("hace 2 h 5 min");
    expect(haceCuanto("2026-12-18T16:00:00Z", AHORA)).toBe("hace 2 h");
    expect(haceCuanto("2026-12-18T18:00:30Z", AHORA)).toBe("hace un momento");
  });

  it("arma las iniciales del pin", () => {
    expect(iniciales("Juana Isabel Cardona")).toBe("JI");
    expect(iniciales("juanis")).toBe("JU");
    expect(iniciales("  ")).toBe("?");
  });
});
