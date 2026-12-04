import { describe, expect, it, vi } from "vitest";

import {
  configDe,
  formularioDesde,
  formularioVacio,
  motivoDeErrorQr,
  msParaRenovar,
  problemaDelArchivoQr,
  QR_MAX_BYTES,
  subirQr,
  problemaDelFormulario,
  resumenDePagos,
  topeAlcanzado,
  usoEnPalabras,
  type TipoDePago,
} from "@/lib/tipos-de-pago";

const tipo = (p: Partial<TipoDePago>): TipoDePago => ({
  id: "1", kind: "contra_entrega", nombre: "Contra entrega", enabled: true, is_default: false, position: 0, instructions: "", config: {}, tiene_qr: false, ...p,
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

describe("transferencia: tipo de documento (HU-PAG-09)", () => {
  const base = { ...formularioVacio(), nombre: "Nequi", entity: "Nequi", accountNumber: "3001234567" };

  it("documentType viaja solo si se escribió y se recorta", () => {
    expect(configDe("transferencia", base)).not.toHaveProperty("documentType");
    const c = configDe("transferencia", { ...base, documentType: " CC ", holderDocument: "123" });
    expect(c).toMatchObject({ documentType: "CC", holderDocument: "123" });
  });

  it("se lee de la config al editar", () => {
    const f = formularioDesde(tipo({ kind: "transferencia", config: { entity: "Nequi", documentType: "NIT", holderDocument: "9" } }));
    expect(f.documentType).toBe("NIT");
  });

  it("un tipo de documento sin número y un dato muy largo se avisan antes de enviar", () => {
    expect(problemaDelFormulario("transferencia", { ...base, documentType: "CC" })).toMatch(/documento del titular/i);
    expect(problemaDelFormulario("transferencia", { ...base, documentType: "CC", holderDocument: "1" })).toBeNull();
    expect(problemaDelFormulario("transferencia", { ...base, holderName: "x".repeat(81) })).toMatch(/80/);
  });
});

describe("código QR de la cuenta (HU-PAG-09)", () => {
  const archivo = (type: string, size: number, name = "qr.png") => ({ name, type, size });

  it("valida formato, peso y vacío antes de subir", () => {
    expect(problemaDelArchivoQr(archivo("image/png", 1000))).toBeNull();
    expect(problemaDelArchivoQr(archivo("image/webp", QR_MAX_BYTES))).toBeNull();
    expect(problemaDelArchivoQr(archivo("application/pdf", 1000, "qr.pdf"))).toMatch(/PNG, JPEG o WEBP/);
    expect(problemaDelArchivoQr(archivo("image/png", QR_MAX_BYTES + 1))).toMatch(/2 MB/);
    expect(problemaDelArchivoQr(archivo("image/png", 0))).toMatch(/vacío/);
  });

  it("el motivo sale del code del servidor, luego del estado y luego del mensaje", () => {
    expect(motivoDeErrorQr(400, "muy_grande")).toMatch(/2 MB/);
    expect(motivoDeErrorQr(400, "formato")).toMatch(/PNG/);
    expect(motivoDeErrorQr(400, "vacio")).toMatch(/vacío/);
    expect(motivoDeErrorQr(403, null)).toMatch(/propietario/);
    expect(motivoDeErrorQr(404, null)).toMatch(/no existe/);
    expect(motivoDeErrorQr(409, "otro", "La cuenta cambió.")).toBe("La cuenta cambió.");
    expect(motivoDeErrorQr(500, null)).toMatch(/No se pudo guardar/);
  });

  it("renueva la URL firmada antes de que caduque", () => {
    expect(msParaRenovar(900)).toBe(870_000);
    expect(msParaRenovar(10)).toBe(15_000);
  });

  it("subirQr manda multipart con el campo `file` y devuelve el motivo del servidor si falla", async () => {
    const f = new File([new Uint8Array(10)], "qr.png", { type: "image/png" });
    const llamadas: { url: string; init?: RequestInit }[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        llamadas.push({ url, init });
        return llamadas.length === 1
          ? { ok: true, status: 200, json: async () => ({ id: "t1", tiene_qr: true }) }
          : { ok: false, status: 400, json: async () => ({ error: { code: "muy_grande", message: "x" } }) };
      }),
    );
    const ok = await subirQr("t1", f);
    expect(ok.ok).toBe(true);
    expect(llamadas[0].url).toBe("/api/pack/payments/types/t1/qr");
    expect(llamadas[0].init?.method).toBe("PUT");
    expect((llamadas[0].init?.body as FormData).get("file")).toBeInstanceOf(File);
    expect(llamadas[0].init?.headers).toBeUndefined(); // sin Content-Type: lo pone el navegador con su boundary
    const mal = await subirQr("t1", f);
    expect(mal).toMatchObject({ ok: false, status: 400 });
    expect(mal.ok === false && mal.mensaje).toMatch(/2 MB/);
    vi.unstubAllGlobals();
  });

  it("no llama al servidor con un archivo inválido", async () => {
    const f = vi.fn();
    vi.stubGlobal("fetch", f);
    const r = await subirQr("t1", new File(["x"], "a.gif", { type: "image/gif" }));
    expect(r.ok).toBe(false);
    expect(f).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});
