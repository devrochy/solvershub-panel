import { describe, expect, it } from "vitest";

import type { AgentPosibles } from "@/lib/api/types";

import {
  estadoDeAccion,
  estadosDelBorrador,
  habilidadesAdmitidas,
  resumenDeEncendidas,
  seccionesPorHabilidad,
} from "./habilidades-con-acciones";

const tool = (name: string) => ({ name, group: "otras", description: "", side_effect: "read", scopes: [], requires_confirmation_default: false });
const POSIBLES: AgentPosibles = {
  type_key: "ventas",
  specialty: { id: "pack_commerce", name: "Comercio", description: "", kind: "especialidad", tools: [tool("crear_pedido"), tool("aplicar_promocion")] },
  customer_data: [{ id: "ventas.pedido", module: "ventas", pack: "pack_commerce", label: "Pedido", fields: [] }],
  transversal: [
    { pack_id: "pack_knowledge", status: "lista", tools: [tool("buscar_conocimiento")] },
    { pack_id: "pack_voice", status: "sin_agregar", tools: [] },
  ],
};

describe("seccionesPorHabilidad", () => {
  it("reparte cada acción una sola vez y no pierde ninguna", () => {
    const enElAgente = ["escalate_to_human", "crear_pedido", "get_customer_profile", "accion_propia"];
    const secciones = seccionesPorHabilidad(enElAgente, POSIBLES);
    expect(secciones.map((s) => [s.titulo, s.acciones])).toEqual([
      ["Comercio", ["crear_pedido"]],
      ["Datos del cliente", ["get_customer_profile"]],
      ["Conocimiento", []],
      ["Respuestas por voz", []],
      ["Conversación", ["escalate_to_human"]],
      ["Otras acciones", ["accion_propia"]],
    ]);
    expect(secciones.flatMap((s) => s.acciones).sort()).toEqual([...enElAgente].sort());
  });

  it("dice qué trae la habilidad y no está en el agente, y cuál falta agregar", () => {
    const [comercio, , conocimiento, voz] = seccionesPorHabilidad(["crear_pedido"], POSIBLES);
    expect(comercio.disponibles).toEqual(["aplicar_promocion"]);
    expect(conocimiento.sinAgregar).toBe(false);
    expect(voz.sinAgregar).toBe(true);
  });
});

describe("estado de una acción", () => {
  it("manda el borrador; si no está, el superpoder que la concede", () => {
    const borrador = estadosDelBorrador({ tools: [{ tool: "a" }, { tool: "b", enabled: false }, null, "x"] });
    expect(["a", "b", "c", "d"].map((t) => estadoDeAccion(t, borrador, ["b", "c"]))).toEqual([
      "encendida",
      "apagada",
      "superpoder",
      "sin_agregar",
    ]);
    expect(estadosDelBorrador(null)).toEqual({});
  });

  it("resume las encendidas", () => {
    expect(resumenDeEncendidas(0, 0)).toBe("");
    expect(resumenDeEncendidas(1, 1)).toBe("1 de 1 acción encendida");
    expect(resumenDeEncendidas(2, 3)).toBe("2 de 3 acciones encendidas");
  });
});

describe("habilidadesAdmitidas", () => {
  const h = (pack_id: string, installed = false) => ({ pack_id, installed });
  it("esconde las que su tipo no admite, salvo que ya la tenga", () => {
    const todas = [h("pack_knowledge"), h("pack_ajeno"), h("pack_viejo", true)];
    expect(habilidadesAdmitidas(todas, POSIBLES).map((x) => x.pack_id)).toEqual(["pack_knowledge", "pack_viejo"]);
    expect(habilidadesAdmitidas(todas, null)).toHaveLength(3);
    expect(habilidadesAdmitidas(todas, { ...POSIBLES, type_key: null })).toHaveLength(3);
  });
});
