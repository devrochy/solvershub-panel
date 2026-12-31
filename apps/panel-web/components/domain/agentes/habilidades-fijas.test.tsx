// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";

import type { AgentPosibles } from "@/lib/api/types";
import { violacionesGraves } from "@/lib/testing/axe";

import { HabilidadesFijas } from "./habilidades-fijas";

afterEach(cleanup);

const tool = (name: string) => ({ name, group: "pedidos", description: "", side_effect: "write", scopes: [], requires_confirmation_default: false });
const POSIBLES: AgentPosibles = {
  type_key: "ventas",
  specialty: { id: "pack_commerce", name: "Comercio", description: "", kind: "especialidad", tools: [tool("crear_pedido"), tool("aplicar_promocion")] },
  customer_data: [
    { id: "ventas.pedido", module: "ventas", pack: "pack_commerce", label: "Pedido a domicilio", fields: [{ key: "name", label: "Nombre", adjustable: true }] },
  ],
  transversal: [],
};
const CONTENIDO = { tools: [{ tool: "crear_pedido" }, { tool: "get_customer_profile", enabled: false }] };

function montar(props: Partial<Parameters<typeof HabilidadesFijas>[0]> = {}) {
  return render(<HabilidadesFijas agenteId="a1" posibles={POSIBLES} contenido={CONTENIDO} porSuperpoder={[]} puedeEditar {...props} />);
}

describe("HabilidadesFijas", () => {
  it("se despliega para ver las acciones de la especialidad con su estado", async () => {
    const { container } = montar();
    expect(screen.queryByText("Crear el pedido")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Comercio/ }));
    const filas = within(screen.getByRole("list", { name: "Acciones de Comercio" })).getAllByRole("listitem");
    expect(filas.map((f) => f.textContent)).toEqual(["Crear el pedidoEncendida", "Aplicar una promociónSin agregar"]);
    expect(screen.getByRole("link", { name: "Ajustar acciones" }).getAttribute("href")).toBe("/agentes/a1/personalizar?paso=habilidades");
    expect(await violacionesGraves(container)).toEqual([]);
  });

  it("Datos del cliente muestra qué puede pedir y sus acciones", () => {
    montar();
    fireEvent.click(screen.getByRole("button", { name: /Datos del cliente/ }));
    expect(screen.getByText("Pedido a domicilio")).toBeTruthy();
    expect(screen.getByText("Puede pedir: Nombre")).toBeTruthy();
    expect(screen.getByText("Ver el perfil del cliente")).toBeTruthy();
    expect(screen.getByText("Apagada")).toBeTruthy();
  });

  it("sin permiso no ofrece ajustar, y sin tipo no muestra nada", () => {
    montar({ puedeEditar: false });
    fireEvent.click(screen.getByRole("button", { name: /Comercio/ }));
    expect(screen.queryByRole("link")).toBeNull();
    cleanup();
    const { container } = montar({ posibles: { type_key: null, specialty: null, customer_data: [], transversal: [] }, contenido: null });
    expect(container.innerHTML).toBe("");
  });
});
