import { describe, expect, it } from "vitest";

import { avanceDelTope, consultaDePreguntas, enlaceDeAyuda, mesDe, mesVecino, pantallaDe, pestanaDe, respuestaDe } from "@/lib/ayuda/bandeja";

// Plataforma → Chat de ayuda (HU-AYU-07): filtros que llegan a la API, mes y qué se dice de cada pregunta.

describe("bandeja del chat de ayuda", () => {
  it("abre en «sin respuesta» y solo pasa a la API lo que conoce", () => {
    expect(pestanaDe({ ver: "otra" })).toBe("sin_respuesta");
    expect(consultaDePreguntas({})).toBe("?resultado=sin_respuesta&limit=25");
    expect(consultaDePreguntas({ ver: "no_sirvio", cursor: "MjAyNw==" })).toBe("?util=false&cursor=MjAyNw%3D%3D&limit=25");
    expect(consultaDePreguntas({ ver: "todas", cursor: "a&b=c" })).toBe("?limit=25");
  });

  it("cambiar de pestaña vuelve a la primera página y conserva el mes", () => {
    expect(enlaceDeAyuda({ mes: "2026-12", cursor: "abc" }, { ver: "todas" })).toBe("/platform/help?ver=todas&mes=2026-12");
    expect(enlaceDeAyuda({})).toBe("/platform/help");
  });

  it("el mes es el que corre en UTC si no viene, no se entiende o es futuro", () => {
    const ahora = new Date("2027-01-01T02:00:00Z");
    expect(["2026-12", undefined, "2027-02", "2026-13", "x"].map((mes) => mesDe({ mes }, ahora))).toEqual(["2026-12", "2027-01", "2027-01", "2027-01", "2027-01"]);
    expect([mesVecino("2027-01", -1), mesVecino("2026-12", 1)]).toEqual(["2026-12", "2027-01"]);
  });

  it("distingue el texto vencido de la pregunta que no se contestó", () => {
    expect(respuestaDe({ pregunta: null, respuesta: null, resultado: "respondida" })).toBe("Este texto ya no está guardado.");
    expect(respuestaDe({ pregunta: "¿x?", respuesta: null, resultado: "error" })).toBe("No llegó a contestarse.");
    expect(respuestaDe({ pregunta: "¿x?", respuesta: "Pulsa.", resultado: "respondida" })).toBe("Pulsa.");
  });

  it("nombra la pantalla del panel y deja la ruta de la app", () => {
    expect(pantallaDe({ superficie: "panel", ruta: "/connections" })).toBe("Panel · Conexiones");
    expect(pantallaDe({ superficie: "apk", ruta: "/cobranza" })).toBe("App · /cobranza");
    expect(pantallaDe({ superficie: "panel", ruta: null })).toBe("Panel");
  });

  it("avisa desde el 80 % del tope", () => {
    expect([7.9, 8, 10].map((gasto_usd) => avanceDelTope({ gasto_usd, tope_usd: 10 }).tono)).toEqual(["default", "warning", "danger"]);
    expect(avanceDelTope({ gasto_usd: 0, tope_usd: 0 }).tono).toBe("danger");
  });
});
