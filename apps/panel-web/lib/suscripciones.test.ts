import { describe, expect, it } from "vitest";

import { hayQueElegirProveedor, textoEstado } from "@/lib/suscripciones";

const base = {
  configurado: null,
  efectivo: null,
  habilitados: [
    { id: "pack_subscriptions", label: "Suscripciones" },
    { id: "pack_cobranza", label: "Cobranza" },
  ],
  mensaje: "",
};

describe("proveedor de suscripciones (HU-SUB-09)", () => {
  it("dice con qué habilidad se cobran los planes", () => {
    expect(textoEstado({ ...base, estado: "ok", efectivo: "pack_cobranza" })).toBe(
      "Los planes se cobran con Cobranza.",
    );
  });

  it("muestra el motivo cuando no hay un proveedor claro", () => {
    const mensaje = "Hay más de un proveedor. Elige uno en la configuración del negocio.";
    expect(textoEstado({ ...base, estado: "ambiguo", mensaje })).toBe(mensaje);
  });

  it("solo pide elegir proveedor cuando hay algo que decidir", () => {
    const uno = [{ id: "pack_subscriptions", label: "Suscripciones" }];
    expect(hayQueElegirProveedor({ ...base, estado: "ok", efectivo: "pack_subscriptions", habilitados: uno })).toBe(false);
    expect(hayQueElegirProveedor({ ...base, estado: "sin_proveedor", habilitados: [] })).toBe(false);
    expect(hayQueElegirProveedor({ ...base, estado: "ok", efectivo: "pack_cobranza" })).toBe(true);
    expect(hayQueElegirProveedor({ ...base, estado: "ambiguo", habilitados: uno })).toBe(true);
    expect(hayQueElegirProveedor({ ...base, estado: "invalido", habilitados: uno })).toBe(true);
  });
});
