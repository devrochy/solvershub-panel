import { describe, expect, it } from "vitest";

import type { AgentSkill } from "@/lib/api/types";
import {
  fichaComoMarkdown,
  fichaDeConfiguracion,
  nombreDeArchivoDeFicha,
  type EntradaDeFicha,
} from "@/lib/ficha-de-configuracion";
import { formasDesde } from "@/lib/formas-de-pago";
import type { TipoDePago } from "@/lib/tipos-de-pago";

const NUMERO = "1234567890123456";
const DOCUMENTO = "900123456";

const CONTRA_ENTREGA: TipoDePago = { id: "ce", kind: "contra_entrega", nombre: "Contra entrega", enabled: true, is_default: false, position: 0, instructions: "", config: {}, tiene_qr: false };
const TRANSFERENCIA: TipoDePago = {
  id: "tr",
  kind: "transferencia",
  nombre: "Bancolombia",
  enabled: true,
  is_default: false,
  position: 1,
  instructions: "",
  config: { entity: "Bancolombia", accountNumber: NUMERO, holderDocument: DOCUMENTO, proof_required: true },
  tiene_qr: false,
};
const EN_LINEA: TipoDePago = { id: "l1", kind: "pago_en_linea", nombre: "Wompi", enabled: true, is_default: true, position: 2, instructions: "", config: { cuenta_id: "c1" }, tiene_qr: false };

const PODERES = [
  { id: "pack_commerce.tomar_pedido", titulo: "Tomar un pedido", activo: true },
  { id: "pack_commerce.pago_en_linea", titulo: "Pago en línea", activo: false },
  { id: "pack_commerce.comprobar_transferencia", titulo: "Comprobar transferencia", activo: true },
];

const skill = (pack_id: string, installed = true, status: AgentSkill["status"] = "active"): AgentSkill => ({ pack_id, installed, status, config: {} });

// El caso de Laura en producción: solo contra entrega, «Comprobar transferencia» encendido, «Pago en línea» apagado.
function laura(extra: Partial<EntradaDeFicha> = {}): EntradaDeFicha {
  return {
    nombre: "Laura",
    conexiones: [{ label: "Chat web", atiende: true }],
    superpoderes: PODERES,
    habilidades: [skill("pack_invoicing"), skill("pack_knowledge"), skill("pack_voice")],
    formas: formasDesde([CONTRA_ENTREGA], [CONTRA_ENTREGA.id]),
    documentos: 0,
    busquedaEnDocumentos: true,
    sinPublicar: true,
    ...extra,
  };
}

describe("ficha de configuración", () => {
  it("avisa cuando «Comprobar transferencia» está encendida y el agente no ofrece transferencia", () => {
    const { revisar } = fichaDeConfiguracion(laura());
    expect(revisar.some((r) => r.includes("«Comprobar transferencia» está encendida") && r.includes("no ofrece transferencia"))).toBe(true);
    expect(revisar.find((r) => r.includes("Comprobar transferencia"))).toContain("Agrega una cuenta en Configuración › Pagos.");
  });

  it("avisa al revés: ofrece pago en línea pero la conversación guiada está apagada", () => {
    const formas = formasDesde([CONTRA_ENTREGA, EN_LINEA], [CONTRA_ENTREGA.id, EN_LINEA.id]);
    const { revisar } = fichaDeConfiguracion(laura({ formas }));
    expect(revisar).toContain("Laura ofrece pago en línea, pero «Pago en línea» está apagada.");
  });

  it("no avisa nada de pagos cuando todo concuerda", () => {
    const poderes = PODERES.map((p) => ({ ...p, activo: p.id.endsWith("tomar_pedido") }));
    const { revisar } = fichaDeConfiguracion(laura({ superpoderes: poderes, documentos: 3 }));
    expect(revisar).toEqual([]);
  });

  it("nombra las habilidades con su texto propio, no como «Habilidad»", () => {
    const md = fichaComoMarkdown(fichaDeConfiguracion(laura({ documentos: 3 })), "16/12/2026");
    expect(md).toContain("Facturación · activa");
    expect(md).toContain("Respuestas por voz · activa");
    expect(md).toContain("Conocimiento · activa, 3 documentos");
    expect(md).not.toMatch(/\bHabilidad ·/);
  });

  it("Conocimiento sin documentos o sin búsqueda en el borrador queda para revisar", () => {
    const { revisar } = fichaDeConfiguracion(laura({ busquedaEnDocumentos: false }));
    expect(revisar).toContain("Conocimiento está agregado pero todavía no hay documentos cargados.");
    expect(revisar).toContain("Conocimiento está agregado, pero el borrador todavía no responde con los documentos.");
  });

  it("una habilidad agregada a medias y un agente sin conexiones también se avisan", () => {
    const { revisar } = fichaDeConfiguracion(laura({ habilidades: [skill("pack_payments", true, "pending_config")], conexiones: [] }));
    expect(revisar).toContain("Pagos en línea está agregada pero falta configurarla.");
    expect(revisar).toContain("Laura todavía no atiende en ninguna conexión.");
  });

  it("omite las secciones que no se pudieron leer y no rompe", () => {
    const ficha = fichaDeConfiguracion(laura({ conexiones: null, superpoderes: null, habilidades: null, formas: null }));
    expect(ficha.secciones).toEqual([]);
    expect(ficha.revisar).toEqual([]);
  });

  it("dice que los superpoderes salen del borrador solo si hay cambios sin publicar", () => {
    const con = fichaDeConfiguracion(laura({ sinPublicar: true })).secciones.find((s) => s.id === "conversaciones");
    const sin = fichaDeConfiguracion(laura({ sinPublicar: false })).secciones.find((s) => s.id === "conversaciones");
    expect(con?.nota).toMatch(/borrador/);
    expect(sin?.nota).toBeUndefined();
  });

  it("el Markdown no trae el número de cuenta ni el documento del titular", () => {
    const formas = formasDesde([CONTRA_ENTREGA, TRANSFERENCIA], [CONTRA_ENTREGA.id, TRANSFERENCIA.id]);
    const md = fichaComoMarkdown(fichaDeConfiguracion(laura({ formas })), "16/12/2026");
    expect(md).toContain("Transferencia · lo ofrece: Bancolombia");
    expect(md).not.toContain(NUMERO);
    expect(md).not.toContain(NUMERO.slice(-4));
    expect(md).not.toContain(DOCUMENTO);
  });

  it("el Markdown lleva título, fecha, lo que hay que revisar y las secciones", () => {
    const md = fichaComoMarkdown(fichaDeConfiguracion(laura()), "16/12/2026");
    expect(md.startsWith("# Configuración de Laura\n")).toBe(true);
    expect(md).toContain("Resumen generado el 16/12/2026");
    expect(md).toContain("## Para revisar");
    expect(md).toContain("## Dónde atiende");
    expect(md).toContain("- ✓ Chat web · atendiendo");
    expect(md).toContain("## Con qué cobra");
    expect(md).toContain("- ✓ Contra entrega · lo ofrece");
    expect(md).toContain("- – Transferencia · no lo ofrece. Agrega una cuenta en Configuración › Pagos.");
    expect(md).toContain("## Conversaciones guiadas");
    expect(md.endsWith("\n")).toBe(true);
  });

  it("sin nada para revisar no pone la sección", () => {
    const poderes = PODERES.map((p) => ({ ...p, activo: p.id.endsWith("tomar_pedido") }));
    const md = fichaComoMarkdown(fichaDeConfiguracion(laura({ superpoderes: poderes, documentos: 3 })), "16/12/2026");
    expect(md).not.toContain("## Para revisar");
  });

  it("el resumen corto dice dónde atiende y con qué cobra, solo con lo que está activo", () => {
    const todas = formasDesde([CONTRA_ENTREGA, TRANSFERENCIA, EN_LINEA], [CONTRA_ENTREGA.id, TRANSFERENCIA.id, EN_LINEA.id]);
    const { resumen } = fichaDeConfiguracion(
      laura({ formas: todas, conexiones: [{ label: "Chat web", atiende: true }, { label: "WhatsApp", atiende: true }, { label: "Bodega", atiende: false }] }),
    );
    expect(resumen).toEqual({ atiende: "Atiende en Chat web y WhatsApp", cobra: "Cobra con contra entrega, transferencia y pago en línea" });
    expect(fichaDeConfiguracion(laura()).resumen).toEqual({ atiende: "Atiende en Chat web", cobra: "Cobra con contra entrega" });
  });

  it("el resumen corto no inventa lo que no se pudo leer ni lo que no hay", () => {
    expect(fichaDeConfiguracion(laura({ conexiones: null, formas: null })).resumen).toEqual({ atiende: null, cobra: null });
    const sinNada = fichaDeConfiguracion(laura({ conexiones: [{ label: "Chat web", atiende: false }], formas: formasDesde([], []) }));
    expect(sinNada.resumen).toEqual({ atiende: "No atiende en ninguna conexión", cobra: "Todavía no ofrece ninguna forma de pago" });
  });

  it("nombre de archivo sin tildes ni símbolos", () => {
    expect(nombreDeArchivoDeFicha("Laura Pérez · Ventas")).toBe("configuracion-laura-perez-ventas.md");
    expect(nombreDeArchivoDeFicha("···")).toBe("configuracion-agente.md");
  });
});
