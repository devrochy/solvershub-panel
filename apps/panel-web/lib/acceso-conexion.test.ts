import { describe, expect, it } from "vitest";

import {
  avisoSinRestringir,
  identificadorLegible,
  instruccionDeCodigo,
  mensajeErrorAcceso,
  modoDeAlta,
  nadiePuedeEscribir,
  sePuedeRestringir,
  vencimientoLegible,
} from "@/lib/acceso-conexion";
import { pestanasDeFicha, tienePestana } from "@/lib/conexion-ficha";

describe("modo de alta por canal (ADR-0228 §6 y adenda)", () => {
  it("WhatsApp oficial y Twilio se autorizan por número; Telegram y QR, por código", () => {
    expect(modoDeAlta("whatsapp_meta")).toBe("numero");
    expect(modoDeAlta("whatsapp_twilio")).toBe("numero");
    expect(modoDeAlta("whatsapp_waweb")).toBe("codigo");
    expect(modoDeAlta("telegram")).toBe("codigo");
  });

  it("el chat web y los demás tipos no se pueden restringir y se explica por qué", () => {
    for (const t of ["webchat", "instagram", "messenger", "google_calendar", "smtp", "manual"] as const) {
      expect(modoDeAlta(t)).toBe("ninguno");
      expect(sePuedeRestringir(t)).toBe(false);
    }
    expect(avisoSinRestringir("webchat")).toMatch(/visitante anónimo/);
    expect(avisoSinRestringir("smtp")).toMatch(/no admite/);
  });
});

describe("la pestaña Acceso en la ficha", () => {
  it("está en los canales que se pueden restringir y en el chat web (para explicar)", () => {
    for (const t of ["whatsapp_meta", "whatsapp_waweb", "whatsapp_twilio", "telegram", "webchat"] as const) {
      expect(tienePestana(t, "acceso")).toBe(true);
    }
    for (const t of ["instagram", "messenger", "google_calendar", "smtp", "manual"] as const) {
      expect(tienePestana(t, "acceso")).toBe(false);
    }
  });

  it("lleva su ruta y su etiqueta, y no va en «Avanzado»", () => {
    const p = pestanasDeFicha("c1", "whatsapp_meta").find((x) => x.slug === "acceso");
    expect(p).toEqual({ slug: "acceso", href: "/connections/c1/access", label: "Acceso", avanzada: false });
  });
});

describe("textos", () => {
  it("el código se explica según el canal y su vencimiento va en minutos", () => {
    expect(instruccionDeCodigo("telegram")).toMatch(/bot en Telegram/);
    expect(instruccionDeCodigo("whatsapp_waweb")).toMatch(/número conectado/);
    expect(vencimientoLegible(600)).toBe("Vence en 10 minutos");
    expect(vencimientoLegible(60)).toBe("Vence en 1 minuto");
    expect(vencimientoLegible(5)).toBe("Vence en 1 minuto");
  });

  it("el identificador se lee como lo entiende el dueño", () => {
    expect(identificadorLegible("whatsapp", "whatsapp:+573001234567")).toBe("+57 300 123 4567");
    expect(identificadorLegible("whatsapp", "whatsapp:+14155552671")).toBe("+14155552671");
    expect(identificadorLegible("whatsapp", "whatsapp:123456789012345@lid")).toBe("Cuenta de WhatsApp sin número visible");
    expect(identificadorLegible("telegram", "7001234567")).toBe("Telegram · id 7001234567");
  });

  it("traduce los errores de la API y cae al texto original si no los conoce", () => {
    expect(mensajeErrorAcceso("contacto_duplicado", "x")).toMatch(/ya está autorizado/);
    expect(mensajeErrorAcceso("personal_en_conexion_publica", "x")).toMatch(/asistente personal/);
    expect(mensajeErrorAcceso("otra_cosa", "texto de la API")).toBe("texto de la API");
    expect(mensajeErrorAcceso(undefined, "texto de la API")).toBe("texto de la API");
  });

  it("una conexión restringida sin contactos no atiende a nadie; una pública, sí", () => {
    expect(nadiePuedeEscribir("restringido", [])).toBe(true);
    expect(nadiePuedeEscribir("restringido", [{ id: "1", canal: "whatsapp", external_id: "whatsapp:+57300" }])).toBe(false);
    expect(nadiePuedeEscribir("publico", [])).toBe(false);
  });
});

describe("quién administra el acceso", () => {
  it("el propietario y el master; un colaborador solo mira", async () => {
    const { puedeAdministrarAcceso } = await import("@/lib/acceso-conexion");
    expect(puedeAdministrarAcceso({ role: "master" })).toBe(true);
    expect(puedeAdministrarAcceso({ role: "colaborador", tenant: { role: "owner" } })).toBe(true);
    expect(puedeAdministrarAcceso({ role: "colaborador", tenant: { role: "colaborador" } })).toBe(false);
    expect(puedeAdministrarAcceso({})).toBe(false);
  });
});
