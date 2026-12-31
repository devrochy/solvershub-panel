import { describe, expect, it } from "vitest";

import { hojaDe, rutasDelMenu } from "@/lib/shell/navegacion";

import {
  accionesDePaleta,
  destinoDeAtajo,
  esCampoEditable,
  filtrar,
  normalizar,
  rutaDeResultado,
  seccionesDePaleta,
} from "./paleta";
import { cookieAtajos, leerAtajosActivos } from "./preferencias";
import { conTextos } from "@/lib/testing/textos";

const TODO = conTextos(() => Object.fromEntries(rutasDelMenu().map((r) => [hojaDe(r).section, "write"])));
const labels = (entradas: { label: string }[]) => entradas.map((e) => e.label);

describe("índice de la paleta: permisos (HU-DS-05)", () => {
  it("con permiso de cobranza, «prome» encuentra Cobranza › Promesas primero", () => {
    const secciones = seccionesDePaleta(TODO);
    const encontradas = filtrar(secciones, "prome", (s) => [s.nombre, s.grupo]);
    expect(encontradas[0]).toMatchObject({ label: "Cobranza › Promesas", href: "/collections/promises" });
  });

  it("un colaborador sin permiso de cobranza no ve ninguna sección de cobranza", () => {
    const colaborador = { conversations: "write", escalations: "read", leads: "read", pack_commerce: "read" };
    const secciones = seccionesDePaleta(colaborador);
    expect(secciones.some((s) => s.href.startsWith("/collections"))).toBe(false);
    expect(labels(filtrar(secciones, "prom", (s) => [s.nombre, s.grupo]))).toEqual(["Ventas › Promociones"]);
  });

  it("solo la sección que permite el permiso, aunque el pack tenga más", () => {
    const secciones = seccionesDePaleta({ "pack_cobranza:clientes": "read" });
    expect(labels(secciones)).toEqual(["Cobranza › Clientes"]);
  });

  it("un pack apagado para el negocio no aparece, aunque haya permiso", () => {
    const secciones = seccionesDePaleta(TODO, { pack_cobranza: { enabled: false }, pack_commerce: { enabled: true } });
    expect(secciones.some((s) => s.href.startsWith("/collections"))).toBe(false);
    expect(secciones.some((s) => s.href === "/commerce/orders")).toBe(true);
  });

  it("sin permisos no hay secciones, y las rutas no se repiten", () => {
    expect(seccionesDePaleta(null)).toEqual([]);
    const hrefs = seccionesDePaleta(TODO).map((s) => s.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });
});

describe("acciones rápidas", () => {
  it("«pausar» aparece solo con escritura en Configuración", () => {
    const conEscritura = accionesDePaleta({ puedeEditarAsistente: true, asistentePausado: false, atajosActivos: true });
    expect(filtrar(conEscritura, "pausar", (a) => [a.label, ...a.palabras])[0]?.id).toBe("pausar-asistente");
    const sinEscritura = accionesDePaleta({ puedeEditarAsistente: false, asistentePausado: false, atajosActivos: true });
    expect(sinEscritura.some((a) => a.id === "pausar-asistente" || a.id === "reactivar-asistente")).toBe(false);
  });

  it("con el asistente pausado ofrece reactivarlo, y el interruptor de atajos dice lo que hará", () => {
    const acciones = accionesDePaleta({ puedeEditarAsistente: true, asistentePausado: true, atajosActivos: false });
    expect(acciones.map((a) => a.id)).toContain("reactivar-asistente");
    expect(acciones.find((a) => a.id === "alternar-atajos")?.label).toBe("Encender atajos de una tecla");
  });
});

describe("filtro", () => {
  it("ignora tildes y mayúsculas", () => {
    expect(normalizar("  Configuración ")).toBe("configuracion");
    const secciones = seccionesDePaleta(TODO);
    expect(labels(filtrar(secciones, "CONFIGURACION", (s) => [s.nombre, s.grupo]))).toContain("Cuenta › Configuración");
  });

  it("el nombre de la sección gana sobre su grupo", () => {
    const secciones = seccionesDePaleta(TODO);
    const co = labels(filtrar(secciones, "co", (s) => [s.nombre, s.grupo]));
    // «Colaboración» (HU-AOS-26) también empieza por «co» y es nombre de sección.
    expect(co.slice(0, 3)).toEqual(["Operación › Conversaciones", "Agentes › Colaboración", "Tu asistente › Conexiones"]);
    expect(co.indexOf("Cobranza › Carteras")).toBeGreaterThan(co.indexOf("Consumo y plan › Costos"));
  });

  it("el inicio de palabra gana sobre una coincidencia en medio", () => {
    const entradas = [{ label: "Comercio › Categorías" }, { label: "Calendario › Tipos de cita" }];
    expect(labels(filtrar(entradas, "cat", (e) => [e.label]))).toEqual(["Comercio › Categorías"]);
    expect(labels(filtrar(entradas, "ita", (e) => [e.label]))).toEqual(["Calendario › Tipos de cita"]);
  });

  it("sin consulta conserva el orden del menú", () => {
    const entradas = [{ label: "b" }, { label: "a" }];
    expect(labels(filtrar(entradas, "", (e) => [e.label]))).toEqual(["b", "a"]);
  });
});

describe("resultados de la búsqueda", () => {
  it("lleva a la ficha cuando existe y a la lista cuando no", () => {
    expect(rutaDeResultado({ id: "c1", tipo: "conversacion", titulo: "Ana", subtitulo: "" })).toBe("/conversations?c=c1");
    expect(rutaDeResultado({ id: "k1", tipo: "cliente_cobranza", titulo: "Ana", subtitulo: "" })).toBe(
      "/collections/customers/k1",
    );
    expect(
      rutaDeResultado({ id: "p1", tipo: "promesa", titulo: "Ana", subtitulo: "", extra: { clienteId: "k1" } }),
    ).toBe("/collections/customers/k1");
    expect(rutaDeResultado({ id: "l1", tipo: "cliente", titulo: "Ana Pérez", subtitulo: "" })).toBe(
      "/leads?q=Ana%20P%C3%A9rez",
    );
    expect(rutaDeResultado({ id: "o1", tipo: "pedido", titulo: "#12", subtitulo: "" })).toBe("/commerce/orders");
    expect(rutaDeResultado({ id: "x", tipo: "desconocido", titulo: "", subtitulo: "" })).toBeNull();
  });
});

describe("atajos g + letra", () => {
  it("van a la primera sección permitida y no hacen nada sin permiso", () => {
    const todo = seccionesDePaleta(TODO);
    expect(destinoDeAtajo("i", todo)).toBe("/dashboard");
    expect(destinoDeAtajo("v", todo)).toBe("/collections");
    const soloComercio = seccionesDePaleta({ pack_commerce: "read" });
    expect(destinoDeAtajo("v", soloComercio)).toBe("/commerce");
    expect(destinoDeAtajo("c", soloComercio)).toBeNull();
    expect(destinoDeAtajo("z", todo)).toBeNull();
  });

  it("los campos editables no disparan atajos", () => {
    expect(esCampoEditable({ tagName: "INPUT" } as unknown as EventTarget)).toBe(true);
    expect(esCampoEditable({ tagName: "DIV", isContentEditable: true } as unknown as EventTarget)).toBe(true);
    expect(esCampoEditable({ tagName: "BUTTON" } as unknown as EventTarget)).toBe(false);
    expect(esCampoEditable(null)).toBe(false);
  });

  it("la preferencia de atajos va encendida por defecto", () => {
    expect(leerAtajosActivos(undefined)).toBe(true);
    expect(leerAtajosActivos("apagados")).toBe(false);
    expect(cookieAtajos(false)).toContain("panel_atajos=apagados");
  });
});
