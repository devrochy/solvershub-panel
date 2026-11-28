import { describe, expect, it } from "vitest";
import { esNavidad } from "./navidad";

// Fechas en UTC; Bogotá va 5 h atrás.
const a = (iso: string, modo: "on" | "off" | "auto" = "auto") => esNavidad(new Date(iso), modo);

describe("esNavidad", () => {
  it("empieza el 1 de diciembre a la medianoche de Bogotá", () => {
    expect(a("2026-12-01T04:59:00Z")).toBe(false); // 30 nov 23:59 en Bogotá
    expect(a("2026-12-01T05:00:00Z")).toBe(true); // 1 dic 00:00 en Bogotá
  });

  it("termina el 6 de enero y el 7 vuelve el logo neutro", () => {
    expect(a("2027-01-07T04:59:00Z")).toBe(true); // 6 ene 23:59 en Bogotá
    expect(a("2027-01-07T05:00:00Z")).toBe(false); // 7 ene 00:00 en Bogotá
  });

  it("no aplica el resto del año", () => {
    expect(a("2026-06-15T12:00:00Z")).toBe(false);
    expect(a("2026-11-28T12:00:00Z")).toBe(false);
  });

  it("el modo forzado manda sobre la fecha", () => {
    expect(a("2026-06-15T12:00:00Z", "on")).toBe(true);
    expect(a("2026-12-25T12:00:00Z", "off")).toBe(false);
  });
});
