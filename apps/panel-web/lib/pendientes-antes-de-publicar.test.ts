import { describe, expect, it } from "vitest";

import type { FormasDePago } from "@/lib/formas-de-pago";
import { pendientesAntesDePublicar } from "@/lib/pendientes-antes-de-publicar";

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
