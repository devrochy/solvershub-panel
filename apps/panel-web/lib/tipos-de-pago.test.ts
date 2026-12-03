import { describe, expect, it } from "vitest";

import {
  configDe,
  formularioDesde,
  formularioVacio,
  problemaDelFormulario,
  resumenDePagos,
  topeAlcanzado,
  usoEnPalabras,
  type TipoDePago,
} from "@/lib/tipos-de-pago";

const tipo = (p: Partial<TipoDePago>): TipoDePago => ({
  id: "1", kind: "contra_entrega", nombre: "Contra entrega", enabled: true, is_default: false, position: 0, instructions: "", config: {}, ...p,
});

describe("tipos de pago", () => {
  it("transferencia: pide banco y número; el OCR exige pedir el comprobante", () => {
    const f = { ...formularioVacio(), nombre: "Bancolombia" };
    expect(problemaDelFormulario("transferencia", f)).toMatch(/banco/i);
    f.entity = "Bancolombia";
    expect(problemaDelFormulario("transferencia", f)).toMatch(/número/i);
    f.accountNumber = " 123 ";
    expect(problemaDelFormulario("transferencia", f)).toBeNull();
    expect(configDe("transferencia", { ...f, proof_required: false, ocr_enabled: true })).toMatchObject({
      accountNumber: "123", proof_required: false, ocr_enabled: false,
    });
  });

  it("pago en línea pide cuenta y manda solo cuenta_id; contra entrega no manda config", () => {
    const f = { ...formularioVacio(), nombre: "Wompi" };
    expect(problemaDelFormulario("pago_en_linea", f)).toMatch(/cuenta wompi/i);
    expect(configDe("pago_en_linea", { ...f, cuenta_id: "abc" })).toEqual({ cuenta_id: "abc" });
    expect(configDe("contra_entrega", f)).toEqual({});
    expect(problemaDelFormulario("contra_entrega", { ...f, nombre: " " })).toMatch(/nombre/i);
  });

  it("al editar recupera lo guardado y respeta comprobante/OCR apagados", () => {
    const f = formularioDesde(tipo({ kind: "transferencia", nombre: "N", config: { entity: "Nequi", accountNumber: "300", proof_required: false } }));
    expect(f).toMatchObject({ entity: "Nequi", accountNumber: "300", proof_required: false, ocr_enabled: true });
  });

  it("el cupo se cuenta en palabras y el tope se detecta", () => {
    expect(usoEnPalabras({ usados: 2, limite: 4 })).toBe("2 de 4 tipos de pago");
    expect(usoEnPalabras({ usados: 1, limite: null })).toBe("1 tipo de pago");
    expect(topeAlcanzado({ usados: 2, limite: 2 })).toBe(true);
    expect(topeAlcanzado({ usados: 9, limite: null })).toBe(false);
  });

  it("el resumen nombra los tipos activos y avisa si no hay ninguno", () => {
    expect(resumenDePagos([tipo({}), tipo({ kind: "pago_en_linea", id: "2" }), tipo({ kind: "transferencia", id: "3", enabled: false })])).toBe(
      "Contra entrega · Pago en línea",
    );
    expect(resumenDePagos([tipo({ enabled: false })])).toBe("Sin formas de pago activas");
  });
});

import { alternarTipo, idsPorDefecto, mismosIds } from "@/lib/tipos-de-pago";

describe("selección del agente", () => {
  const ce = tipo({ id: "ce" });
  const tr = tipo({ id: "tr", kind: "transferencia" });
  const apagada = tipo({ id: "ap", kind: "transferencia", enabled: false });
  const l1 = tipo({ id: "l1", kind: "pago_en_linea", is_default: true });
  const l2 = tipo({ id: "l2", kind: "pago_en_linea" });
  const todos = [ce, tr, apagada, l1, l2];

  it("por defecto: lo encendido que no es en línea y el en línea predeterminado", () => {
    expect(idsPorDefecto(todos).sort()).toEqual(["ce", "l1", "tr"]);
  });

  it("elegir otro pago en línea reemplaza al anterior; los demás se suman y se quitan", () => {
    expect(alternarTipo(todos, ["ce", "l1"], "l2").sort()).toEqual(["ce", "l2"]);
    expect(alternarTipo(todos, ["ce"], "tr").sort()).toEqual(["ce", "tr"]);
    expect(alternarTipo(todos, ["ce", "tr"], "tr")).toEqual(["ce"]);
  });

  it("compara sin importar el orden", () => {
    expect(mismosIds(["a", "b"], ["b", "a"])).toBe(true);
    expect(mismosIds(["a"], ["a", "b"])).toBe(false);
  });
});
