import { describe, expect, it } from "vitest";

import {
  ESTADOS_DE_COMPROBANTE,
  ESTADO_DE_COMPROBANTE,
  POR_PAGINA,
  consultaDeBandeja,
  consultaDeExportacion,
  esPropietarioOMaster,
  plazoDeDatos,
  puedeActuar,
  puedeEncender,
} from "@/lib/facturacion";

describe("consultaDeBandeja", () => {
  it("manda solo lo elegido y la página como límite y desplazamiento", () => {
    const qs = consultaDeBandeja({ status: "emitida", q: " OC-1 ", customer: "", page: "3" });
    expect(qs.get("status")).toBe("emitida");
    expect(qs.get("q")).toBe("OC-1");
    expect(qs.has("customer")).toBe(false);
    expect(qs.get("limit")).toBe(String(POR_PAGINA));
    expect(qs.get("offset")).toBe(String(2 * POR_PAGINA));
  });

  it("una página inválida cae en la primera", () => {
    expect(consultaDeBandeja({ page: "-4" }).get("offset")).toBe("0");
    expect(consultaDeBandeja({ page: "x" }).get("offset")).toBe("0");
  });

  it("la exportación no lleva búsqueda ni paginación", () => {
    const qs = consultaDeExportacion({ status: "emitida", q: "x", customer: "y", date_from: "2026-01-01", page: "2" });
    expect([...qs.keys()].sort()).toEqual(["date_from", "status"]);
  });
});

describe("estados", () => {
  it("todos los estados tienen etiqueta en español, sin guion bajo", () => {
    for (const estado of ESTADOS_DE_COMPROBANTE) {
      expect(ESTADO_DE_COMPROBANTE[estado].label).not.toMatch(/_/);
    }
  });
});

describe("permisos", () => {
  it("actúan el propietario, el master y quien tiene escritura en la sección", () => {
    expect(puedeActuar({ role: "colaborador", tenant: { role: "owner" } })).toBe(true);
    expect(puedeActuar({ role: "master" })).toBe(true);
    expect(puedeActuar({ role: "colaborador", permissions: { pack_invoicing: "write" } })).toBe(true);
  });

  it("quien solo lee, o no tiene concesión, no actúa", () => {
    expect(puedeActuar({ role: "colaborador", permissions: { pack_invoicing: "read" } })).toBe(false);
    expect(puedeActuar({ role: "colaborador", permissions: {} })).toBe(false);
    expect(puedeActuar(null)).toBe(false);
  });

  it("la configuración es del propietario o del master; encender solo del master", () => {
    expect(esPropietarioOMaster({ role: "colaborador", tenant: { role: "owner" } })).toBe(true);
    expect(esPropietarioOMaster({ role: "colaborador", permissions: { pack_invoicing: "write" } })).toBe(false);
    expect(puedeEncender({ role: "master" })).toBe(true);
    expect(puedeEncender({ role: "tester" })).toBe(true); // el tester actúa como master en test
    expect(puedeEncender({ role: "colaborador", tenant: { role: "owner" } })).toBe(false);
  });
});

describe("plazoDeDatos", () => {
  const ahora = new Date("2026-12-02T12:00:00Z");

  it("sin plazo no dice nada; vencido lo dice", () => {
    expect(plazoDeDatos(null, false, ahora)).toBeNull();
    expect(plazoDeDatos("2026-12-01T12:00:00Z", true, ahora)).toMatch(/venció/);
  });

  it("cuenta en horas por debajo de dos días y en días después", () => {
    expect(plazoDeDatos("2026-12-02T17:00:00Z", false, ahora)).toBe("Quedan 5 h para completar los datos");
    expect(plazoDeDatos("2026-12-06T12:00:00Z", false, ahora)).toBe("Quedan 4 días para completar los datos");
  });
});
