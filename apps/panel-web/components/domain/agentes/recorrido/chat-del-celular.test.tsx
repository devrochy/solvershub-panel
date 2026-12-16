// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { ChatDelCelular } from "@/components/domain/agentes/recorrido/chat-del-celular";
import type { ChatDePrueba } from "@/lib/use-chat-de-prueba";

afterEach(cleanup);

function chat(enviar = vi.fn(async () => true)): ChatDePrueba {
  return {
    turnos: [],
    setTurnos: vi.fn(),
    cargando: false,
    setEstado: vi.fn(),
    enviar,
    reiniciar: vi.fn(async () => true),
  };
}

/** Las frases de prueba del celular se pueden contraer para darle más pantalla a la conversación. */
describe("ChatDelCelular · frases para probar", () => {
  it("empiezan a la vista, se ocultan y se vuelven a mostrar", () => {
    render(<ChatDelCelular chat={chat()} agente="Ana" negocio="Casa" sugerencias={["¿Qué precio tiene?", "¿Abren hoy?"]} />);
    const boton = screen.getByRole("button", { name: /Ocultar/ });
    expect(boton.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByRole("group", { name: "Frases para probar" })).toBeTruthy();

    fireEvent.click(boton);
    const mostrar = screen.getByRole("button", { name: /Mostrar/ });
    expect(mostrar.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByRole("group", { name: "Frases para probar" })).toBeNull();
    // La caja para escribir sigue ahí.
    expect(screen.getByLabelText("Mensaje para Ana")).toBeTruthy();

    fireEvent.click(mostrar);
    expect(screen.getByRole("group", { name: "Frases para probar" })).toBeTruthy();
  });

  it("tocar una frase la envía", () => {
    const enviar = vi.fn(async () => true);
    render(<ChatDelCelular chat={chat(enviar)} agente="Ana" negocio="Casa" sugerencias={["¿Abren hoy?"]} />);
    fireEvent.click(screen.getByRole("button", { name: "¿Abren hoy?" }));
    expect(enviar).toHaveBeenCalledWith("¿Abren hoy?");
  });
});
