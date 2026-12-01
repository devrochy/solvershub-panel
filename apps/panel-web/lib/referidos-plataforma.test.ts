import { describe, expect, it } from "vitest";

import type { ReferidosProgramaOut } from "@/lib/api/types";

import {
  cambiosDelPrograma,
  consultaDeBandeja,
  enlaceDeBandeja,
  mensajeDeAnulacion,
  motivoLegible,
  puedeAnular,
  validarPrograma,
  valoresIniciales,
  viaLegible,
} from "./referidos-plataforma";

const PROGRAMA: ReferidosProgramaOut = {
  vendedor_id: "3f1c2b6e-8a4d-4c1e-9b7a-2d5e6f708192",
  activo: false,
  version: 3,
  espera_dias: 15,
  vigencia_atribucion_dias: 90,
  vigencia_pago_dias: 180,
  espera_sin_ciclo_max_dias: 90,
  proveedores_que_califican: ["wompi", "asistente"],
  referidor_plan_minimo: "free",
  tope_otorgados_mes_referidor: 5,
  tope_creditos_mes_referidor: 30000,
  tope_creditos_mes_programa: 300000,
  recompensas: {
    basic: { referidor: 3000, referido: 1500 },
    premium: { referidor: 7000, referido: 3000 },
    empresarial: { referidor: 18000, referido: 6000 },
  },
  techo_recompensa: 50000,
};
const ID = "3f1c2b6e-8a4d-4c1e-9b7a-2d5e6f708192";

describe("configuración del programa de referidos", () => {
  it("sin tocar nada no hay cambios que guardar", () => {
    expect(cambiosDelPrograma(PROGRAMA, valoresIniciales(PROGRAMA))).toBeNull();
    // Escribir un motivo solo no es un cambio.
    expect(cambiosDelPrograma(PROGRAMA, { ...valoresIniciales(PROGRAMA), motivo: "x" })).toBeNull();
  });

  it("solo viaja lo que cambió, con la recompensa del plan tocado y el motivo", () => {
    const v = valoresIniciales(PROGRAMA);
    v.enteros.espera_dias = 20;
    v.recompensas.premium.referidor = 9000;
    v.motivo = "  Promoción de diciembre  ";
    expect(cambiosDelPrograma(PROGRAMA, v)).toEqual({
      espera_dias: 20,
      recompensas: { premium: { referidor: 9000 } },
      motivo: "Promoción de diciembre",
    });
  });

  it("los medios de pago se comparan sin importar el orden", () => {
    const v = valoresIniciales(PROGRAMA);
    v.proveedores = ["asistente", "wompi"];
    expect(cambiosDelPrograma(PROGRAMA, v)).toBeNull();
    v.proveedores = ["wompi"];
    expect(cambiosDelPrograma(PROGRAMA, v)).toEqual({ proveedores_que_califican: ["wompi"] });
  });

  it("avisa antes de enviar un monto sobre el techo o sin medios de pago", () => {
    const v = valoresIniciales(PROGRAMA);
    v.recompensas.basic.referido = 60000;
    v.proveedores = [];
    const errores = validarPrograma(v, PROGRAMA.techo_recompensa);
    expect(errores).toHaveLength(2);
    expect(errores.join(" ")).toContain("50000");
  });
});

describe("bandeja y anulación", () => {
  it("anular exige la bandera del servidor y un estado anulable", () => {
    expect(puedeAnular({ estado: "en_espera", puede_anular: true })).toBe(true);
    expect(puedeAnular({ estado: "atribuido", puede_anular: true })).toBe(true);
    expect(puedeAnular({ estado: "otorgado", puede_anular: false })).toBe(false);
    expect(puedeAnular({ estado: "anulado", puede_anular: true })).toBe(false);
  });

  it("un 409 `ya_otorgado` se explica y recarga la bandeja", () => {
    const r = mensajeDeAnulacion(409, { code: "ya_otorgado", error: "x" });
    expect(r.mensaje).toMatch(/ya recibió sus créditos/);
    expect(r.recargar).toBe(true);
  });

  it("los demás errores traen su mensaje", () => {
    expect(mensajeDeAnulacion(422, { fields: { motivo: "Muy corto." } })).toEqual({ mensaje: "Muy corto.", recargar: false });
    expect(mensajeDeAnulacion(403, null).recargar).toBe(false);
    expect(mensajeDeAnulacion(404, null).recargar).toBe(true);
    expect(mensajeDeAnulacion(500, null).mensaje).toMatch(/No se pudo/);
  });

  it("la consulta solo lleva filtros válidos", () => {
    expect(consultaDeBandeja({ estado: "en_espera", tenant_id: ID, cursor: "abc=" })).toBe(`?limit=25&estado=en_espera&tenant_id=${ID}&cursor=abc%3D`);
    expect(consultaDeBandeja({ estado: "hack", tenant_id: "../x", cursor: "x".repeat(201) })).toBe("?limit=25");
  });

  it("cambiar un filtro vuelve a la primera página", () => {
    expect(enlaceDeBandeja({ estado: "otorgado", cursor: "c1" }, { estado: "en_espera" })).toBe("/plataforma/referidos?estado=en_espera");
    expect(enlaceDeBandeja({ estado: "otorgado" }, { tenant_id: ID })).toBe(`/plataforma/referidos?estado=otorgado&tenant_id=${ID}`);
  });

  it("traduce los motivos internos y marca las reglas del antiabuso", () => {
    expect(motivoLegible("pago_revertido")).toBe("El pago se revirtió");
    expect(motivoLegible("mismo_duenio")).toBe("Regla antiabuso: mismo duenio");
    expect(motivoLegible(null)).toBe("");
  });
});

describe("viaLegible", () => {
  it("nombra las cuatro vías que escribe el backend y deja pasar una desconocida", () => {
    expect(viaLegible("landing")).toBe("Formulario de la landing");
    expect(viaLegible("asistente")).toBe("Por el chat con el asistente");
    expect(viaLegible("revision")).toBe("Alta aprobada en revisión");
    expect(viaLegible("manual")).toBe("Alta manual");
    expect(viaLegible("otra")).toBe("otra");
  });
});
