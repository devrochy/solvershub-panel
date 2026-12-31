import { describe, expect, it } from "vitest";

import {
  AVISO_SIN_CANAL,
  aunNoAtiende,
  destinoElegible,
  elegidasIniciales,
  esAsistentePersonal,
  motivoNoElegible,
  sinConexionRestringida,
} from "@/lib/asistente-personal";
import type { PublishTarget } from "@/lib/api/types";

function destino(parcial: Partial<PublishTarget> = {}): PublishTarget {
  return {
    connection_id: "c1",
    label: "Mi número",
    channel: "whatsapp",
    installed: false,
    covers_skills: true,
    missing_skills: [],
    active_release_id: null,
    acceso: "publico",
    ...parcial,
  };
}

const restringido = destino({ connection_id: "r1", acceso: "restringido" });
const publico = destino({ connection_id: "p1", acceso: "publico" });

describe("asistente personal en el recorrido (HU-PERS-09)", () => {
  it("solo el tipo `personal` es personal", () => {
    expect(esAsistentePersonal("personal")).toBe(true);
    expect(esAsistentePersonal("ventas")).toBe(false);
    expect(esAsistentePersonal(null)).toBe(false);
    expect(esAsistentePersonal(undefined)).toBe(false);
  });

  it("un agente de cliente puede ir en cualquier conexión que cubra sus habilidades, pública o no", () => {
    expect(destinoElegible(publico, false)).toBe(true);
    expect(destinoElegible(restringido, false)).toBe(true);
    expect(destinoElegible(destino({ covers_skills: false }), false)).toBe(
      false,
    );
  });

  it("un personal solo puede ir en una conexión restringida", () => {
    expect(destinoElegible(restringido, true)).toBe(true);
    expect(destinoElegible(publico, true)).toBe(false);
    expect(
      destinoElegible(
        destino({ acceso: "restringido", covers_skills: false }),
        true,
      ),
    ).toBe(false);
  });

  it("explica por qué una conexión pública no sirve y adónde ir a restringirla", () => {
    const m = motivoNoElegible(publico, true);
    expect(m?.texto).toMatch(/pública/);
    expect(m?.texto).toMatch(/cualquiera/);
    expect(m?.href).toBe("/connections/p1/access");
    expect(m?.enlace).toMatch(/Restringir/);
  });

  it("el chat web nunca se puede restringir: el motivo lo dice y no manda a Acceso a intentarlo", () => {
    const m = motivoNoElegible(
      destino({ connection_id: "w1", channel: "webchat" }),
      true,
    );
    expect(m?.texto).toMatch(/visitante anónimo/);
    expect(m?.href).toBeNull();
  });

  it("sin motivo cuando la conexión sí sirve o el agente no es personal", () => {
    expect(motivoNoElegible(restringido, true)).toBeNull();
    expect(motivoNoElegible(publico, false)).toBeNull();
  });

  it("una conexión restringida a la que le faltan habilidades no cuenta como pública", () => {
    // El motivo de las habilidades ya lo da la fila; no se mezcla con el de acceso.
    expect(
      motivoNoElegible(
        destino({ acceso: "restringido", covers_skills: false }),
        true,
      ),
    ).toBeNull();
  });

  describe("conexiones marcadas al abrir «Dónde atiende»", () => {
    it("un personal nunca llega con una pública marcada, aunque ya esté instalado o sea la única", () => {
      expect(
        elegidasIniciales([destino({ installed: true })], "editar", true),
      ).toEqual([]);
      expect(elegidasIniciales([publico], "crear", true)).toEqual([]);
    });

    it("al crear, un personal llega con la primera restringida que sirve", () => {
      expect(elegidasIniciales([publico, restringido], "crear", true)).toEqual([
        "r1",
      ]);
    });

    it("un agente de cliente conserva el comportamiento de siempre", () => {
      const instalada = destino({ connection_id: "i1", installed: true });
      expect(elegidasIniciales([publico, instalada], "editar", false)).toEqual([
        "i1",
      ]);
      expect(elegidasIniciales([publico], "editar", false)).toEqual(["p1"]); // la única
      expect(
        elegidasIniciales(
          [publico, destino({ connection_id: "p2" })],
          "crear",
          false,
        ),
      ).toEqual(["p1"]);
      expect(
        elegidasIniciales(
          [publico, destino({ connection_id: "p2" })],
          "editar",
          false,
        ),
      ).toEqual([]);
    });
  });

  describe("sin conexión restringida", () => {
    it("un personal sin ninguna restringida que sirva debe elegir o crear una", () => {
      expect(sinConexionRestringida([], true)).toBe(true);
      expect(sinConexionRestringida([publico], true)).toBe(true);
      expect(
        sinConexionRestringida(
          [destino({ acceso: "restringido", covers_skills: false })],
          true,
        ),
      ).toBe(true);
      expect(sinConexionRestringida([publico, restringido], true)).toBe(false);
    });

    it("un agente de cliente nunca lo necesita", () => {
      expect(sinConexionRestringida([], false)).toBe(false);
    });
  });

  describe("aviso «aún no atiende por ningún canal» al probar", () => {
    it("un personal que no atiende en ninguna conexión aún no atiende", () => {
      expect(aunNoAtiende(true, [])).toBe(true);
      expect(aunNoAtiende(true, [{ atiende: false }])).toBe(true);
    });

    it("deja de avisar cuando atiende en alguna conexión", () => {
      expect(aunNoAtiende(true, [{ atiende: false }, { atiende: true }])).toBe(false);
    });

    it("un agente de cliente nunca lleva este aviso", () => {
      expect(aunNoAtiende(false, [])).toBe(false);
    });

    it("el aviso dice que se puede probar y que aún no atiende", () => {
      expect(AVISO_SIN_CANAL()).toMatch(/aún no atiende por ningún canal/);
      expect(AVISO_SIN_CANAL()).toMatch(/puedes probarlo/i);
    });
  });
});
