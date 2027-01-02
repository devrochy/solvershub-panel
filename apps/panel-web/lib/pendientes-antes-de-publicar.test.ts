import { describe, expect, it } from "vitest";

import type { FormasDePago } from "@/lib/formas-de-pago";
import { pendientesAntesDePublicar, textoDePendientes } from "@/lib/pendientes-antes-de-publicar";

// HU-UX-35: las formas de pago a medias entran como opcional, sin repetir «Pago en línea».

function formas(method: "transferencia" | "pago_en_linea", estado: "activa" | "falta_configurar"): FormasDePago {
  return {
    pago_en_linea_disponible: false, transfer_proof_required: true, tipos: [], seleccion: [],
    forms: [{ method, label: method === "transferencia" ? "Transferencia" : "Pago en línea", enabled: true, estado, falta: "Falta configurar.", nombres: [] }],
  };
}

describe("pendientes antes de publicar: formas a medias", () => {
  it("una forma a medias entra como opcional con «Configurar» en Pagos", () => {
    const r = pendientesAntesDePublicar([], formas("transferencia", "falta_configurar"), {});
    expect(r.obligatorios).toEqual([]);
    expect(r.opcionales).toEqual([{ id: "forma-transferencia", titulo: "Transferencia", descripcion: "Falta configurar.", ajuste: "pagos" }]);
  });

  it("una forma activa no figura", () => {
    const r = pendientesAntesDePublicar([], formas("transferencia", "activa"), {});
    expect(r.opcionales).toEqual([]);
  });

  it("«Pago en línea» a medias figura una sola vez", () => {
    const r = pendientesAntesDePublicar([], formas("pago_en_linea", "falta_configurar"), {});
    expect(r.obligatorios.map((o) => o.id)).toEqual(["pago-en-linea"]);
    expect(r.opcionales).toEqual([]);
    // Apagada por el dueño pero a medias: sin obligatorio, entra una sola vez como opcional.
    const apagada = pendientesAntesDePublicar([], formas("pago_en_linea", "falta_configurar"), { pago_en_linea: false });
    expect(apagada.opcionales.map((o) => o.id)).toEqual(["forma-pago_en_linea"]);
  });
});

describe("pendientes antes de publicar: sin repetir ni alarmar", () => {
  it("con datos cargados ya no pide cargar el catálogo", () => {
    const requisitos = [
      { skill: "pack_commerce", kind: "sin_contenido", title: "", explanation: "", section: "pack_commerce", content: "catalogo" },
    ] as unknown as Parameters<typeof pendientesAntesDePublicar>[0];
    expect(pendientesAntesDePublicar(requisitos, null, {}).opcionales).toHaveLength(1);
    expect(pendientesAntesDePublicar(requisitos, null, {}, { conDatos: true }).opcionales).toEqual([]);
  });

  it("la habilidad propia sin configurar es necesaria; la de otro módulo, un complemento", () => {
    const requisitos = [
      { skill: "pack_calendar", kind: "habilidad_sin_configurar", title: "Agenda", explanation: "Define tu horario.", section: "pack_calendar" },
    ] as unknown as Parameters<typeof pendientesAntesDePublicar>[0];
    const de = (propia: string) => pendientesAntesDePublicar(requisitos, null, {}, { propias: new Set([propia]) }).opcionales[0].necesario;
    expect(de("pack_calendar")).toBe(true);
    expect(de("pack_inmobiliario")).toBeUndefined();
    expect(textoDePendientes(0, 1, "Tomás")).toBe("Completa esto para que Tomás pueda hacer su trabajo");
  });

  it("si el agente no ofrece pago en línea, no pide configurar Pagos", () => {
    const requisitos = [
      { skill: "pack_payments", kind: "habilidad_sin_configurar", title: "Pagos", explanation: "", section: "pagos" },
    ] as unknown as Parameters<typeof pendientesAntesDePublicar>[0];
    expect(pendientesAntesDePublicar(requisitos, formas("pago_en_linea", "activa"), { pago_en_linea: false }).opcionales).toEqual([]);
  });

  it("lo obligatorio manda; lo opcional solo invita", () => {
    expect(textoDePendientes(2, 1)).toBe("Antes de publicar: faltan 2 cosas");
    expect(textoDePendientes(0, 2)).toBe("Puedes completar 2 cosas después");
  });
});
