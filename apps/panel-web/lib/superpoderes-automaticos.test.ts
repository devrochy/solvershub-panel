import { describe, expect, it } from "vitest";

import { formasDesde } from "@/lib/formas-de-pago";
import { automaticosAlCrear, automaticosDe, conAutomaticos, esOpcional } from "@/lib/superpoderes-automaticos";
import type { TipoDePago } from "@/lib/tipos-de-pago";

const PEDIDO = "pack_commerce.tomar_pedido";
const EN_LINEA = "pack_commerce.pago_en_linea";
const TRANSFERENCIA = "pack_commerce.comprobar_transferencia";
const AGENDA = "pack_calendar.agendar_cita";
const catalogo = [PEDIDO, EN_LINEA, TRANSFERENCIA, AGENDA].map((id) => ({ id }));

function tipo(id: string, kind: TipoDePago["kind"]): TipoDePago {
  return { id, kind, nombre: kind, enabled: true, position: 0, instructions: "", is_default: false, config: {} } as unknown as TipoDePago;
}

describe("superpoderes automáticos", () => {
  it("Tomar un pedido siempre está activo y lo propio de otras habilidades no es automático", () => {
    const auto = automaticosDe(catalogo, null);
    expect(auto[PEDIDO]).toMatchObject({ activo: true });
    expect(auto[AGENDA]).toBeUndefined();
  });

  it("sin formas de pago, los de pago siguen siendo un interruptor", () => {
    const auto = automaticosDe(catalogo, null);
    expect(auto[EN_LINEA]).toBeUndefined();
    expect(auto[TRANSFERENCIA]).toBeUndefined();
  });

  it("transferencia queda activa si el agente la ofrece y pago en línea queda sin activar si no", () => {
    const tipos = [tipo("t1", "contra_entrega"), tipo("t2", "transferencia")];
    const formas = formasDesde(tipos, ["t1", "t2"]);
    const auto = automaticosDe(catalogo, formas);
    expect(auto[TRANSFERENCIA]).toEqual({ activo: true, linea: "Activo porque este agente ofrece transferencia." });
    expect(auto[EN_LINEA].activo).toBe(false);
    expect(auto[EN_LINEA].linea).toContain("Sin activar: este agente no ofrece pago en línea.");
    expect(auto[EN_LINEA].linea).toContain("Configuración › Pagos");
  });

  it("el estado del editor queda como lo dejará el servidor y conserva las frases propias", () => {
    const formas = formasDesde([tipo("t1", "contra_entrega")], ["t1"]);
    const estado = {
      superpoderes: {
        [PEDIDO]: { activo: false, frases: [] },
        [EN_LINEA]: { activo: true, frases: ["quiero pagar mi pedido"] },
        [AGENDA]: { activo: true, frases: [] },
      },
    };
    const nuevo = conAutomaticos(estado, automaticosDe(catalogo, formas));
    expect(nuevo.superpoderes[PEDIDO].activo).toBe(true);
    expect(nuevo.superpoderes[EN_LINEA]).toEqual({ activo: false, frases: ["quiero pagar mi pedido"] });
    expect(nuevo.superpoderes[AGENDA].activo).toBe(true);
  });

  it("no cambia nada (misma referencia) si ya estaba al día", () => {
    const estado = { superpoderes: { [PEDIDO]: { activo: true, frases: [] } } };
    expect(conAutomaticos(estado, automaticosDe([{ id: PEDIDO }], null))).toBe(estado);
  });
});

describe("automaticosAlCrear", () => {
  const catalogo = [
    { id: "pack_commerce.tomar_pedido" },
    { id: "pack_calendar.agendar_cita" },
    { id: "pack_invoicing.facturacion" },
  ];
  it("un borrador vacío enciende lo propio del tipo y deja lo optativo a decisión del dueño", () => {
    const salida = automaticosAlCrear(catalogo, null, {}, {});
    expect(salida["pack_calendar.agendar_cita"].activo).toBe(true);
    expect(salida["pack_commerce.tomar_pedido"].activo).toBe(true);
    expect(salida).not.toHaveProperty("pack_invoicing.facturacion");
    expect(esOpcional("pack_invoicing.facturacion")).toBe(true);
  });
  it("respeta lo que se apagó a mano si queda otro encendido", () => {
    const salida = automaticosAlCrear(catalogo, null, {}, { "pack_commerce.tomar_pedido": { activo: true } });
    expect(salida).not.toHaveProperty("pack_calendar.agendar_cita");
  });
});
