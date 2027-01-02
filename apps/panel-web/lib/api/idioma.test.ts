import { afterEach, describe, expect, it } from "vitest";

import { respuestaDeLaApi, textoDeLaApi } from "@/lib/api/idioma";

const estado = (globalThis as unknown as { __shI18n: { fijo?: string } }).__shI18n;
afterEach(() => void (estado.fijo = "es"));

describe("textos de la API", () => {
  it("en español no cambia nada", () => {
    expect(textoDeLaApi("Cliente no encontrado.")).toBe("Cliente no encontrado.");
  });

  it("en inglés traduce los fijos y los que llevan datos; lo desconocido sale igual", () => {
    estado.fijo = "en";
    expect(textoDeLaApi("Cliente no encontrado.")).toBe("Customer not found.");
    expect(textoDeLaApi("La conversación ya la atiende Ana.")).toBe("Ana is already handling the conversation.");
    expect(textoDeLaApi("Algo nuevo del backend.")).toBe("Algo nuevo del backend.");
    const fin = "Registra los pagos o elimina las cuotas pendientes primero.";
    expect(textoDeLaApi(`No se puede eliminar: este cliente tiene 1 préstamo sin pagar. ${fin}`)).toMatch(
      /^It can't be deleted: this customer has 1 unpaid loan\./,
    );
    expect(textoDeLaApi(`No se puede eliminar: esta cartera tiene 3 préstamos sin pagar. ${fin}`)).toMatch(
      /^It can't be deleted: this portfolio has 3 unpaid loans\./,
    );
  });

  it("en un catálogo traduce lo que se muestra y respeta claves, valores y frases", () => {
    estado.fijo = "en";
    const tipo = { key: "ventas", name: "Ventas", valor: "Ventas", phrases: ["Ventas"] };
    expect(respuestaDeLaApi("/admin/agent-types", { types: [tipo] })).toEqual({ types: [{ ...tipo, name: "Sales" }] });
  });

  it("los datos del negocio no se traducen", () => {
    estado.fijo = "en";
    for (const ruta of [
      "/pack/payments/types",
      "/admin/agents/1",
      "/admin/agents",
      "/admin/coordinator",
      "/admin/plugins/pack_commerce/config",
      "/admin/settings/message-templates",
      "/admin/connections",
    ]) {
      const datos = { name: "Ventas", title: "Ventas", label: "Transferencia", descripcion: "Agenda" };
      expect(respuestaDeLaApi(ruta, datos)).toBe(datos);
    }
  });

  it("en una ruta con rótulos, los nombres y valores del negocio se quedan igual", () => {
    estado.fijo = "en";
    const plan = { metrics: [{ label: "Tipos de pago" }], by_agent: [{ name: "Ventas" }] };
    expect(respuestaDeLaApi("/admin/plan", plan)).toEqual({ ...plan, metrics: [{ label: "Payment types" }] });
    const propuesta = { cambios: [{ etiqueta: "Calidez", actual: "Cercano", propuesto: { etiqueta: "Ventas" } }] };
    expect(respuestaDeLaApi("/admin/settings/asistente/voz/aplicar", propuesta)).toEqual({
      cambios: [{ etiqueta: "Warmth", actual: "Cercano", propuesto: { etiqueta: "Ventas" } }],
    });
  });
});
