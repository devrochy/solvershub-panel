import { describe, expect, it } from "vitest";

import { formasDesde } from "@/lib/formas-de-pago";
import {
  bajadaDeCobros,
  elegidasDe,
  formasCambiaron,
  lineaDelHorario,
} from "@/lib/habilidades-de-la-ruta";
import type { HorarioDelAgente } from "@/lib/horario-del-agente";
import { lugarDeLaRuta } from "@/lib/requisitos-de-agente";
import { pruebasDeFrasesPropias, respuestaAFrasePropia } from "@/lib/vista-previa";
import { conTextos } from "@/lib/testing/textos";

const FORMAS = conTextos(() => formasDesde(
  [
    { id: "ce", kind: "contra_entrega", nombre: "Contra entrega", enabled: true, is_default: false, position: 0, instructions: "", config: {}, tiene_qr: false },
    { id: "tr", kind: "transferencia", nombre: "Banco", enabled: true, is_default: false, position: 1, instructions: "", config: {}, tiene_qr: false },
  ],
  ["ce"],
));

describe("estación 2 de la ruta (HU-UX-28)", () => {
  it("la bajada dice cuántas preguntas quedan", () => {
    expect(bajadaDeCobros(1)).toBe("Una pregunta. Lo demás ya lo sabe hacer.");
    expect(bajadaDeCobros(2)).toBe("Dos preguntas. Lo demás ya lo sabe hacer.");
  });

  it("el horario: el propio si lo tiene, si no el del negocio, y sin API el de Configuración", () => {
    const negocio: HorarioDelAgente = {
      source: "negocio",
      schedule: null,
      business_hours: { ranges: [{ day: 1, from: "08:00", to: "18:00" }] },
      lock_version: 1,
    };
    expect(lineaDelHorario(negocio, null)).toMatch(/^Atiende en el horario del negocio: .*8:00/);
    expect(lineaDelHorario({ ...negocio, source: "agente", schedule: { ranges: [] } }, null)).toBe(
      "Atiende en su propio horario: Sin horario definido",
    );
    expect(lineaDelHorario(null, "lun a vie, 8:00–18:00")).toBe("Atiende en el horario del negocio: lun a vie, 8:00–18:00");
    expect(lineaDelHorario(null, null)).toBe("Atiende en el horario del negocio: sin horario definido");
  });

  it("las formas: solo cambia lo encendido y se sabe si hay que guardar", () => {
    const elegidas = elegidasDe(FORMAS);
    expect(elegidas).toEqual({ efectivo_contraentrega: true, transferencia: false, pago_en_linea: false });
    expect(formasCambiaron(FORMAS, elegidas)).toBe(false);
    const otras = { ...elegidas, transferencia: true };
    expect(formasCambiaron(FORMAS, otras)).toBe(true);
  });

  it("las frases propias se prueban en el celular: las últimas primero, sin repetir las del guion", () => {
    const pruebas = pruebasDeFrasesPropias(
      [
        { texto: "uno", superpoder: "A" },
        { texto: "Quiero hacer un pedido", superpoder: "A" },
        { texto: "dos", superpoder: "B" },
        { texto: "tres", superpoder: "B" },
      ],
      [{ id: "pedido", texto: "Quiero hacer un pedido" }],
    );
    expect(pruebas.map((p) => p.texto)).toEqual(["tres", "dos"]);
    expect(respuestaAFrasePropia("Tomar pedidos")[0].texto).toContain("«Tomar pedidos»");
  });

  it("dice dónde se hace después cada salida del panel (bienvenida sin enlaces)", () => {
    expect(lugarDeLaRuta("/commerce/products")).toBe("Comercio › Productos");
    expect(lugarDeLaRuta("/calendar?ajustes=tipos")).toBe("Calendario");
    expect(lugarDeLaRuta("/settings?seccion=pagos")).toBe("Configuración › Pagos");
    expect(lugarDeLaRuta("/skills/pack_commerce")).toBe("Habilidades");
    expect(lugarDeLaRuta("/otra")).toBe("el panel");
  });
});
