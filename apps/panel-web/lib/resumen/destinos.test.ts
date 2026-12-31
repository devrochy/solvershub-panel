import { describe, expect, it } from "vitest";

import { hrefDeDestino } from "./destinos";

describe("hrefDeDestino (ADR-0171)", () => {
  it("traduce las rutas lógicas del backend a pantallas del panel", () => {
    expect(hrefDeDestino({ ruta: "conversaciones", params: {} })).toBe("/conversations");
    expect(hrefDeDestino({ ruta: "escalaciones", params: { estado: "pendiente" } })).toBe(
      "/escalations?estado=pendiente",
    );
    expect(hrefDeDestino({ ruta: "comercio.pedidos", params: { estado: "abierto" } })).toBe(
      "/commerce/orders?estado=abierto",
    );
    expect(hrefDeDestino({ ruta: "calendario.citas", params: { periodo: "hoy" } })).toBe("/calendar");
    expect(hrefDeDestino({ ruta: "cobranza.carteras", params: { mora: "1" } })).toBe("/collections/portfolios");
    expect(hrefDeDestino({ ruta: "cobranza.promesas", params: { estado: "pendiente" } })).toBe(
      "/collections/promises?estado=pendiente",
    );
    expect(hrefDeDestino({ ruta: "comercio.pedidos", params: { pago: "pagado" } })).toBe(
      "/commerce/orders?pago=pagado",
    );
    expect(hrefDeDestino({ ruta: "suscripciones", params: {} })).toBe("/subscriptions");
    expect(hrefDeDestino({ ruta: "leads", params: {} })).toBe("/leads");
  });

  it("al agente va por su ref y la pestaña, y la de conversaciones es la de por defecto", () => {
    expect(hrefDeDestino({ ruta: "agente", params: { ref: "general", pestana: "consumo" } })).toBe(
      "/agents/general?tab=consumo",
    );
    expect(hrefDeDestino({ ruta: "agente", params: { ref: "abc-123", pestana: "tareas" } })).toBe(
      "/agents/abc-123?ver=tareas",
    );
    expect(hrefDeDestino({ ruta: "agente", params: { ref: "abc-123", pestana: "conversaciones" } })).toBe(
      "/agents/abc-123",
    );
    expect(hrefDeDestino({ ruta: "agente", params: { ref: "abc-123", pestana: "inventada" } })).toBe("/agents/abc-123");
    expect(hrefDeDestino({ ruta: "agente", params: {} })).toBeUndefined();
  });

  it("solo pasa los filtros que la pantalla destino lee de la URL", () => {
    expect(hrefDeDestino({ ruta: "suscripciones.pagos", params: { vencidos: "1", otro: "x" } })).toBe(
      "/subscriptions/payments?vencidos=1",
    );
    expect(hrefDeDestino({ ruta: "suscripciones.lista", params: { estado: "activa" } })).toBe(
      "/subscriptions/list?estado=activa",
    );
    expect(hrefDeDestino({ ruta: "suscripciones.lista", params: {} })).toBe("/subscriptions/list");
  });

  it("un destino desconocido o ausente deja la tarjeta sin enlace", () => {
    expect(hrefDeDestino({ ruta: "no.existe", params: {} })).toBeUndefined();
    expect(hrefDeDestino(null)).toBeUndefined();
    expect(hrefDeDestino(undefined)).toBeUndefined();
  });
});
