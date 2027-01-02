import { describe, expect, it } from "vitest";

import { AJUSTES_POR_MODULO, esquemaCurado, rutaDeAjustes } from "@/lib/ajustes-de-modulo";

const esquema = {
  title: "CobranzaConfig",
  properties: {
    umbral_mora_dias: { type: "integer" },
    aviso_vencimiento_dias: { type: "integer" },
    jwt_secret: { type: "string", writeOnly: true },
    pago_numero_cuenta: { type: "string" },
    propietario_whatsapp: { type: "string" },
  },
  required: ["jwt_secret", "umbral_mora_dias"],
};

describe("ajustes por módulo (HU-CFG-14)", () => {
  it("deja solo los campos acordados y no repite secretos ni lo que tiene pantalla propia", () => {
    const curado = esquemaCurado("pack_cobranza", esquema) as { properties: Record<string, unknown>; required: string[] };
    expect(Object.keys(curado.properties)).toEqual(["umbral_mora_dias", "aviso_vencimiento_dias"]);
    // Un obligatorio que ya no se muestra no bloquea el guardado.
    expect(curado.required).toEqual(["umbral_mora_dias"]);
  });

  it("Ventas deja elegir las unidades por compra de la tienda (HU-TDA-07)", () => {
    const curado = esquemaCurado("pack_commerce", { properties: { tienda_max_unidades: { type: "integer" }, order_prefix: { type: "string" } } });
    expect(Object.keys((curado as { properties: object }).properties)).toEqual(["tienda_max_unidades"]);
  });

  it("cada campo sale con nombre legible y los de un grupo van juntos (panel#215)", () => {
    for (const [pack, { campos }] of Object.entries(AJUSTES_POR_MODULO)) {
      const crudo = { properties: Object.fromEntries([...campos].reverse().map((c) => [c, { type: "string", title: "Dias Crudo" }])) };
      const props = Object.values((esquemaCurado(pack, crudo) as { properties: Record<string, { title: string; "x-group": string }> }).properties);
      expect(props).toHaveLength(campos.length);
      expect(props.filter((p) => p.title === "Dias Crudo" || !p["x-group"])).toEqual([]);
      const seguidos = props.map((p) => p["x-group"]).filter((g, i, todos) => g !== todos[i - 1]);
      expect(new Set(seguidos).size).toBe(seguidos.length);
    }
  });

  it("un pack sin lista conserva su formulario completo", () => {
    expect(esquemaCurado("pack_payments", esquema)).toBe(esquema);
  });

  it("si la lista no coincide con ningún campo, no deja la pantalla vacía", () => {
    const otro = { properties: { algo_nuevo: { type: "string" } } };
    expect(esquemaCurado("pack_cobranza", otro)).toBe(otro);
  });

  it("los módulos con validaciones propias son Cobranza, Suscripciones y Agenda", () => {
    const con = Object.entries(AJUSTES_POR_MODULO)
      .filter(([, m]) => m.conValidaciones)
      .map(([pack]) => pack)
      .sort();
    expect(con).toEqual(["pack_calendar", "pack_cobranza", "pack_subscriptions"]);
  });

  it("la ruta del botón «Ajustes» es la de la habilidad", () => {
    expect(rutaDeAjustes("pack_calendar")).toBe("/skills/pack_calendar");
  });
});
