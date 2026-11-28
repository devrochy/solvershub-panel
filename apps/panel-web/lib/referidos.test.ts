import { describe, expect, it } from "vitest";

import {
  consultaDeReferidos,
  detalleDelReferido,
  enlaceDeReferidos,
  enlaceDeWhatsApp,
  esperaEnPalabras,
  fechaCorta,
  fechaDelReferido,
  reglasDelPrograma,
} from "./referidos";

const BASE = {
  id: "3f1c2b6e-8a4d-4c1e-9b7a-2d5e6f708192",
  nombre: "Estudio Aurora",
  plan: "basic",
  plan_nombre: "Básico",
  recompensa: 12000,
  otorgado_en: null,
  motivo_publico: null,
  created_at: "2026-11-01T10:00:00Z",
} as const;

describe("referidos del owner", () => {
  it("la fecha corta va en la zona del negocio", () => {
    expect(fechaCorta("2026-12-12T03:00:00Z", "America/Bogota")).toBe("11 dic");
    expect(fechaCorta("2026-12-12T15:00:00Z", "America/Bogota")).toBe("12 dic");
    expect(fechaCorta(null)).toBe("");
    expect(fechaCorta("no es fecha")).toBe("");
  });

  it("un referido en espera dice cuándo libera", () => {
    const r = { ...BASE, estado: "en_espera" as const, libera_en: "2026-12-12T15:00:00Z" };
    expect(fechaDelReferido(r, "America/Bogota")).toBe("libera el 12 dic");
    expect(detalleDelReferido(r, "America/Bogota")).toBe("En espera · libera el 12 dic");
  });

  it("uno entregado dice cuándo, y uno anulado trae el motivo público", () => {
    const entregado = { ...BASE, estado: "otorgado" as const, libera_en: null, otorgado_en: "2026-12-03T15:00:00Z" };
    expect(fechaDelReferido(entregado, "America/Bogota")).toBe("entregado el 3 dic");
    const anulado = { ...BASE, estado: "anulado" as const, libera_en: null, motivo_publico: "El pago se revirtió" };
    expect(detalleDelReferido(anulado)).toBe("Anulado · El pago se revirtió");
    expect(fechaDelReferido(anulado)).toBe("");
  });

  it("compartir por WhatsApp lleva el enlace de la API codificado", () => {
    const url = enlaceDeWhatsApp("https://solvershub.site/?ref=K7M2P9QX");
    expect(url.startsWith("https://wa.me/?text=")).toBe(true);
    expect(decodeURIComponent(url.split("text=")[1])).toContain("solvershub.site/?ref=K7M2P9QX");
  });

  it("las reglas nombran la espera real", () => {
    expect(esperaEnPalabras(15)).toBe("15 días");
    expect(esperaEnPalabras(1)).toBe("1 día");
    expect(esperaEnPalabras(null)).toBe("unos días");
    expect(reglasDelPrograma({ espera_dias: 15 }).join(" ")).toContain("15 días después de ese primer pago");
  });

  it("la consulta solo lleva un estado válido y un cursor acotado", () => {
    expect(consultaDeReferidos({ estado: "en_espera", cursor: "abc=" })).toBe("?limit=10&estado=en_espera&cursor=abc%3D");
    expect(consultaDeReferidos({ estado: "hack", cursor: "x".repeat(201) })).toBe("?limit=10");
  });

  it("cambiar el filtro vuelve a la primera página", () => {
    expect(enlaceDeReferidos({ estado: "otorgado", cursor: "c1" }, { estado: "en_espera" })).toBe("/referidos?estado=en_espera");
    expect(enlaceDeReferidos({ estado: "otorgado", cursor: "c1" }, { cursor: "c2" })).toBe("/referidos?estado=otorgado&cursor=c2");
    expect(enlaceDeReferidos({ estado: "otorgado" }, { estado: undefined })).toBe("/referidos");
  });
});
