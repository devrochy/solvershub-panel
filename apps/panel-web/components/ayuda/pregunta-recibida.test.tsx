// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it } from "vitest";

import { PreguntaRecibida } from "@/components/ayuda/pregunta-recibida";
import type { AyudaConsultaRecibida } from "@/lib/api/types";

const CONSULTA: AyudaConsultaRecibida = {
  id: "6f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b",
  tenant_id: "7f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b",
  tenant_name: "Café Aurora",
  created_at: "2027-01-01T12:00:00Z",
  pregunta: '¿Cómo agendo? <img src=x onerror="alert(1)">',
  respuesta: "1. Entra a **Agenda**.",
  resultado: "respondida",
  nivel: "administrador",
  superficie: "panel",
  ruta: "/calendar",
  util: false,
  motivo_no_util: "incompleta",
  fuentes: [
    { slug: "02-guia/agenda", ancla: "crear", titulo: "Crear una cita" },
    { slug: "02-guia/vieja", ancla: "x", titulo: null },
  ],
  contenido_version: 4,
};

afterEach(cleanup);

describe("pregunta recibida", () => {
  it("trae la pregunta, la respuesta, el motivo, las fuentes y la versión, sin insertar HTML", async () => {
    const { container } = render(<ul><PreguntaRecibida consulta={CONSULTA} zona="America/Bogota" /></ul>);
    expect(container.querySelector("img")).toBeNull();
    expect(screen.getByText(/Café Aurora · Administrador · Panel · .* · 01\/01\/2027 07:00/)).toBeTruthy();
    expect(screen.getByText("Agenda").tagName).toBe("STRONG");
    expect(screen.getByText("Incompleta")).toBeTruthy();
    expect(screen.getByText("Crear una cita").getAttribute("href")).toMatch(/#crear$/);
    expect(screen.getByText("02-guia/vieja (ya no está en la guía)").tagName).toBe("SPAN");
    expect(screen.getByText("4")).toBeTruthy();
    expect((await axe.run(container, { rules: { "color-contrast": { enabled: false } } })).violations).toEqual([]);
  });

  it("dice que el texto ya no está cuando se venció", () => {
    render(<ul><PreguntaRecibida consulta={{ ...CONSULTA, pregunta: null, respuesta: null, util: null, motivo_no_util: null, fuentes: [] }} zona="America/Bogota" /></ul>);
    expect(screen.getAllByText("Este texto ya no está guardado.")).toHaveLength(2);
  });
});
