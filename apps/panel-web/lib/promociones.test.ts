import { describe, expect, it } from "vitest";

import type { PromocionOut } from "@/lib/api/types";
import {
  PROMOCION_VACIA,
  confirmacionDeAccionDePromocion,
  cuerpoDePromocion,
  cuerpoDePromocionConEstado,
  descuentoEnPalabras,
  estadoDePromocion,
  formularioDePromocion,
  textoDeCupo,
  textoDePlanDePromocion,
} from "@/lib/promociones";

const promo: PromocionOut = {
  id: "p1", etiqueta: "Lanzamiento", codigo: "lanzamiento", tipo_descuento: "porcentaje", valor: 20, periodos: 3,
  plan_id: "plan-pro", vigente_desde: null, vigente_hasta: null, max_canjes: 50, activa: true,
  canjes_usados: 12, canjes_restantes: 38,
};

const valido = { ...PROMOCION_VACIA, etiqueta: "Lanzamiento", valor: "20" };

describe("cuerpo de la promoción (HU-SUB-34)", () => {
  it("un porcentaje válido sale con los valores por defecto del servidor", () => {
    expect(cuerpoDePromocion(valido)).toEqual({
      cuerpo: {
        etiqueta: "Lanzamiento", codigo: null, tipo_descuento: "porcentaje", valor: 20, periodos: 1, plan_id: null,
        vigente_desde: null, vigente_hasta: null, max_canjes: null, activa: true,
      },
    });
  });

  it("pide el nombre y un descuento mayor a 0", () => {
    expect(cuerpoDePromocion({ ...valido, etiqueta: "  " })).toEqual({ error: "Escribe el nombre de la promoción." });
    expect(cuerpoDePromocion({ ...valido, valor: "" })).toMatchObject({ error: expect.stringMatching(/mayor a 0/) });
    expect(cuerpoDePromocion({ ...valido, valor: "0" })).toMatchObject({ error: expect.stringMatching(/mayor a 0/) });
  });

  it("un porcentaje es un entero de 1 a 99", () => {
    for (const valor of ["100", "150", "12.5"]) {
      expect(cuerpoDePromocion({ ...valido, valor })).toMatchObject({ error: expect.stringMatching(/1 a 99/) });
    }
    expect(cuerpoDePromocion({ ...valido, valor: "99" })).toHaveProperty("cuerpo");
  });

  it("un monto fijo descuenta un solo cobro aunque el formulario traiga más", () => {
    const r = cuerpoDePromocion({ ...valido, tipo_descuento: "monto", valor: "10000", periodos: "6" });
    expect(r).toMatchObject({ error: expect.stringMatching(/un solo cobro/) });
    const ok = cuerpoDePromocion({ ...valido, tipo_descuento: "monto", valor: "10000", periodos: "1" });
    expect(ok).toMatchObject({ cuerpo: { tipo_descuento: "monto", valor: 10000, periodos: 1 } });
  });

  it("los cobros que descuenta van de 1 a 12", () => {
    expect(cuerpoDePromocion({ ...valido, periodos: "13" })).toMatchObject({ error: expect.stringMatching(/1 a 12/) });
    expect(cuerpoDePromocion({ ...valido, periodos: "0" })).toMatchObject({ error: expect.stringMatching(/1 a 12/) });
    expect(cuerpoDePromocion({ ...valido, periodos: "12" })).toMatchObject({ cuerpo: { periodos: 12 } });
  });

  it("valida el código antes de enviarlo y lo deja vacío si no hay", () => {
    expect(cuerpoDePromocion({ ...valido, codigo: "ab" })).toMatchObject({ error: expect.stringMatching(/3 a 40/) });
    expect(cuerpoDePromocion({ ...valido, codigo: "con espacio" })).toMatchObject({ error: expect.stringMatching(/sin espacios/) });
    expect(cuerpoDePromocion({ ...valido, codigo: " LANZA-20 " })).toMatchObject({ cuerpo: { codigo: "LANZA-20" } });
  });

  it("el tope de canjes es un entero desde 1 o queda sin tope", () => {
    expect(cuerpoDePromocion({ ...valido, max_canjes: "0" })).toMatchObject({ error: expect.stringMatching(/desde 1/) });
    expect(cuerpoDePromocion({ ...valido, max_canjes: "2.5" })).toMatchObject({ error: expect.stringMatching(/desde 1/) });
    expect(cuerpoDePromocion({ ...valido, max_canjes: "50" })).toMatchObject({ cuerpo: { max_canjes: 50 } });
  });

  it("no deja terminar antes de empezar; el último día vale hasta que termina", () => {
    expect(cuerpoDePromocion({ ...valido, desde: "2026-12-10", hasta: "2026-12-09" })).toMatchObject({
      error: expect.stringMatching(/antes de empezar/),
    });
    const r = cuerpoDePromocion({ ...valido, desde: "2026-12-10", hasta: "2026-12-10" });
    expect("cuerpo" in r).toBe(true);
    if ("cuerpo" in r) {
      const desde = new Date(r.cuerpo.vigente_desde as string);
      const hasta = new Date(r.cuerpo.vigente_hasta as string);
      expect(desde.getTime()).toBeLessThan(hasta.getTime());
      // El día elegido entra completo: el límite exclusivo es la medianoche siguiente.
      expect(hasta.getTime() - desde.getTime()).toBeGreaterThanOrEqual(23 * 3600_000);
    }
  });
});

describe("formulario de una promoción que existe", () => {
  it("devuelve lo que ya tiene, con los números como texto", () => {
    expect(formularioDePromocion(promo)).toMatchObject({
      etiqueta: "Lanzamiento", codigo: "lanzamiento", valor: "20", periodos: "3", plan_id: "plan-pro", max_canjes: "50", activa: true,
    });
    expect(formularioDePromocion(null)).toEqual(PROMOCION_VACIA);
  });

  it("ida y vuelta de la vigencia: el día que se eligió es el que se ve al editar", () => {
    const r = cuerpoDePromocion({ ...valido, desde: "2026-12-01", hasta: "2026-12-31" });
    if (!("cuerpo" in r)) throw new Error("debía ser válido");
    const f = formularioDePromocion({ ...promo, vigente_desde: r.cuerpo.vigente_desde, vigente_hasta: r.cuerpo.vigente_hasta });
    expect(f.desde).toBe("2026-12-01");
    expect(f.hasta).toBe("2026-12-31");
  });

  it("activar o pausar conserva todo lo demás", () => {
    expect(cuerpoDePromocionConEstado(promo, false)).toEqual({
      etiqueta: "Lanzamiento", codigo: "lanzamiento", tipo_descuento: "porcentaje", valor: 20, periodos: 3, plan_id: "plan-pro",
      vigente_desde: null, vigente_hasta: null, max_canjes: 50, activa: false,
    });
  });
});

describe("textos y estado", () => {
  it("dice el descuento en palabras", () => {
    expect(descuentoEnPalabras(promo)).toBe("20 % de descuento en los primeros 3 cobros");
    expect(descuentoEnPalabras({ ...promo, periodos: 1 })).toBe("20 % de descuento en el primer cobro");
    expect(descuentoEnPalabras({ tipo_descuento: "monto", valor: 10000, periodos: 1 })).toMatch(/10\.000 de descuento en el primer cobro/);
  });

  it("dice a qué plan aplica", () => {
    const planes = [{ id: "plan-pro", nombre: "Plan Pro" }];
    expect(textoDePlanDePromocion(promo, planes)).toBe("Plan Pro");
    expect(textoDePlanDePromocion({ plan_id: null }, planes)).toBe("Cualquier plan de pago");
    expect(textoDePlanDePromocion({ plan_id: "otro" }, planes)).toBe("Un plan que ya no existe");
  });

  it("dice el cupo con tope y sin él", () => {
    expect(textoDeCupo(promo)).toBe("12 de 50 usados · quedan 38");
    expect(textoDeCupo({ max_canjes: null, canjes_usados: 3, canjes_restantes: null })).toBe("Sin tope · 3 canjes");
    expect(textoDeCupo({ max_canjes: null, canjes_usados: 1, canjes_restantes: null })).toBe("Sin tope · 1 canje");
  });

  it("el estado es lo que vería el cliente hoy", () => {
    const ahora = new Date("2026-12-10T12:00:00Z");
    expect(estadoDePromocion(promo, ahora)).toBe("activa");
    expect(estadoDePromocion({ ...promo, activa: false }, ahora)).toBe("pausada");
    expect(estadoDePromocion({ ...promo, canjes_restantes: 0 }, ahora)).toBe("agotada");
    expect(estadoDePromocion({ ...promo, vigente_desde: "2026-12-20T05:00:00Z" }, ahora)).toBe("programada");
    expect(estadoDePromocion({ ...promo, vigente_hasta: "2026-12-05T05:00:00Z" }, ahora)).toBe("vencida");
    // Pausada gana sobre agotada o vencida: es lo que el dueño decidió.
    expect(estadoDePromocion({ ...promo, activa: false, canjes_restantes: 0 }, ahora)).toBe("pausada");
  });

  it("las confirmaciones dicen que los canjes ya hechos se conservan", () => {
    expect(confirmacionDeAccionDePromocion("pausar", promo).description).toMatch(/conservan su descuento/);
    expect(confirmacionDeAccionDePromocion("eliminar", promo)).toMatchObject({ destructive: true, confirmLabel: "Eliminar promoción" });
    expect(confirmacionDeAccionDePromocion("activar", promo).destructive).toBe(false);
  });
});
