// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";

import { PasoPublicar } from "@/components/domain/agentes/recorrido/pasos";
import { preguntasDeRevisar } from "@/components/domain/agentes/recorrido/preguntas-de-revisar";
import type { PublishTarget } from "@/lib/api/types";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }) }));

function destino(parcial: Partial<PublishTarget>): PublishTarget {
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

const publica = destino({ connection_id: "p1", label: "Número de la tienda" });
const restringida = destino({ connection_id: "r1", label: "Mi número personal", acceso: "restringido" });
const chat = destino({ connection_id: "w1", label: "Chat web", channel: "webchat" });

afterEach(cleanup);

function paso(destinos: PublishTarget[], personal: boolean, elegidas: string[] = []) {
  return render(
    <PasoPublicar
      destinos={destinos}
      destinosError={null}
      personal={personal}
      elegidas={elegidas}
      alternar={vi.fn()}
      errores={{}}
      notas=""
      setNotas={vi.fn()}
    />,
  );
}

describe("publicar un asistente personal (HU-PERS-09)", () => {
  it("la conexión pública queda deshabilitada, con el motivo y el enlace a su pestaña Acceso", () => {
    paso([publica, restringida], true);
    expect((screen.getByRole("checkbox", { name: /Número de la tienda/ }) as HTMLInputElement).disabled).toBe(true);
    expect((screen.getByRole("checkbox", { name: /Mi número personal/ }) as HTMLInputElement).disabled).toBe(false);
    expect(screen.getByText(/cualquiera podría escribirle a tu asistente personal/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Restringir en Acceso" }).getAttribute("href")).toBe("/conexiones/p1/acceso");
  });

  it("el chat web explica que no se puede restringir, sin enlace", () => {
    paso([chat, restringida], true);
    expect(screen.getByText(/visitante anónimo/)).toBeTruthy();
    expect(screen.queryByRole("link", { name: /Restringir/ })).toBeNull();
  });

  it("sin ninguna restringida pide elegir o crear una, y no deja marcar ninguna", () => {
    paso([publica], true);
    expect(screen.getByRole("status").textContent).toMatch(/solo atiende en una conexión restringida/);
    expect((screen.getByRole("checkbox", { name: /Número de la tienda/ }) as HTMLInputElement).disabled).toBe(true);
  });

  it("un agente de cliente no cambia: la conexión pública se elige y no hay avisos de personal", () => {
    paso([publica], false);
    expect((screen.getByRole("checkbox", { name: /Número de la tienda/ }) as HTMLInputElement).disabled).toBe(false);
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.queryByText(/asistente personal/)).toBeNull();
  });
});

describe("«¿Dónde atiende?» de la ruta con un asistente personal", () => {
  function canales(destinos: PublishTarget[], personal: boolean, elegidas: string[] = []) {
    const preguntas = preguntasDeRevisar({
      nombre: "Mi asistente",
      revision: null,
      pendientes: 0,
      prueba: { mensajes: 0, probado: false, exigida: false, contenido: null },
      canales: { tipo: "conexiones", destinos, destinosError: null, elegidas, personal, alternar: vi.fn() },
    });
    const dondeAtiende = preguntas.find((p) => p.id === "canales")!;
    render(<div>{dondeAtiende.contenido}</div>);
    return dondeAtiende;
  }

  it("solo la restringida se puede encender; la pública explica por qué no y adónde ir", () => {
    canales([publica, restringida], true, ["r1"]);
    expect((screen.getByRole("switch", { name: /Atiende en Número de la tienda/ }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole("switch", { name: /Atiende en Mi número personal/ }) as HTMLButtonElement).disabled).toBe(false);
    expect(screen.getByRole("link", { name: "Restringir en Acceso" }).getAttribute("href")).toBe("/conexiones/p1/acceso");
  });

  it("una restringida sin nombre dice que solo la persona le escribe, no «tus clientes»", () => {
    canales([destino({ connection_id: "r2", label: "", acceso: "restringido" })], true, ["r2"]);
    expect(screen.getByText("Solo tú le escribes por aquí.")).toBeTruthy();
    expect(screen.queryByText(/Tus clientes/)).toBeNull();
  });

  it("sin restringida avisa y manda a Conexiones; no deja continuar sin elegir una", () => {
    const pregunta = canales([publica], true);
    const aviso = screen.getByRole("status");
    expect(aviso.textContent).toMatch(/restringe una de tus conexiones o conecta una nueva/i);
    expect(within(aviso).getByRole("link", { name: "Ir a Conexiones" }).getAttribute("href")).toBe("/conexiones");
    expect(pregunta.puedeContinuar).toBe(false);
  });

  it("un agente de cliente ve lo de siempre, sin aviso de personal", () => {
    canales([publica], false, ["p1"]);
    expect(screen.queryByRole("status")).toBeNull();
    expect((screen.getByRole("switch", { name: /Atiende en Número de la tienda/ }) as HTMLButtonElement).disabled).toBe(false);
  });
});

describe("aviso «aún no atiende por ningún canal» (HU-PERS-09)", () => {
  it("con enlace a publicar para quien edita", async () => {
    const { AvisoSinCanal } = await import("@/components/domain/agentes/aviso-sin-canal");
    render(<AvisoSinCanal publicarHref="/agentes/a1/personalizar?paso=publicar" />);
    expect(screen.getByRole("status").textContent).toMatch(/aún no atiende por ningún canal/);
    expect(screen.getByRole("link", { name: /Publicarlo en una conexión restringida/ }).getAttribute("href")).toBe(
      "/agentes/a1/personalizar?paso=publicar",
    );
  });

  it("sin enlace para quien solo mira, pero el aviso se ve", async () => {
    const { AvisoSinCanal } = await import("@/components/domain/agentes/aviso-sin-canal");
    render(<AvisoSinCanal />);
    expect(screen.getByRole("status").textContent).toMatch(/Puedes probarlo aquí/);
    expect(screen.queryByRole("link")).toBeNull();
  });
});
