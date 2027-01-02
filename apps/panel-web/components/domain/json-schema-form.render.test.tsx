// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

import { getToasts, resetToasts as limpiarToasts } from "@/lib/toast-store";
import { violacionesGraves } from "@/lib/testing/axe";

import { JsonSchemaForm } from "./json-schema-form";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));

const SCHEMA = {
  type: "object",
  required: ["nombre"],
  properties: {
    nombre: { type: "string", title: "Nombre del negocio" },
    max_cuotas: { type: "integer", title: "Cuotas máximas", minimum: 1 },
    activo: { type: "boolean", title: "Activo" },
    canal: { type: "string", title: "Canal", enum: ["whatsapp", "web"], "x-enum-labels": ["WhatsApp", "Chat web"] },
    extra: { type: "object", title: "Datos extra" },
  },
};

function renderFormulario(onSaved = vi.fn()) {
  render(
    <JsonSchemaForm
      resourcePath="/api/prueba"
      schema={SCHEMA}
      initialValues={{ nombre: "Tienda de prueba", max_cuotas: 3, activo: true, canal: "web" }}
      configuredSecrets={[]}
      onSaved={onSaved}
    />,
  );
  return onSaved;
}

const respuesta = (status: number, body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } }));

beforeEach(() => {
  refresh.mockClear();
  limpiarToasts();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("JsonSchemaForm (HU-UI-04)", () => {
  it("dibuja un control etiquetado por cada tipo del schema", () => {
    renderFormulario();
    expect((screen.getByLabelText(/Nombre del negocio/) as HTMLInputElement).value).toBe("Tienda de prueba");
    expect((screen.getByLabelText(/Cuotas máximas/) as HTMLInputElement).type).toBe("number");
    expect(screen.getByRole("switch", { name: /Activo/ }).getAttribute("aria-checked")).toBe("true");
    expect(screen.getByLabelText(/Canal/).tagName).toBe("SELECT");
    expect(screen.getByLabelText(/Datos extra/).tagName).toBe("TEXTAREA");
  });

  it("un JSON inválido se marca en su campo y no se envía", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    renderFormulario();

    fireEvent.change(screen.getByLabelText(/Datos extra/), { target: { value: "{ no es json" } });
    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));

    expect(await screen.findByText("El JSON no es válido.")).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("una lista de objetos se lee y se edita como JSON, y la de números se envía como números (panel#215)", async () => {
    const fetchMock = vi.fn(() => respuesta(200, { ok: true }));
    vi.stubGlobal("fetch", fetchMock);
    render(
      <JsonSchemaForm
        resourcePath="/api/prueba"
        schema={{ type: "object", properties: {
          ventana: { type: "array", title: "Ventana", items: { type: "object" } },
          dias: { type: "array", title: "Días", items: { type: "integer" } },
        } }}
        initialValues={{ ventana: [{ day: 0, from: "07:00", to: "19:00" }], dias: [-3, 0] }}
        configuredSecrets={[]}
      />,
    );
    const ventana = screen.getByLabelText("Ventana") as HTMLTextAreaElement;
    const dias = screen.getByLabelText("Días") as HTMLTextAreaElement;
    expect(ventana.value).toContain('"from": "07:00"');
    expect(ventana.value).not.toContain("[object Object]");
    // El salto de línea se conserva mientras se escribe.
    fireEvent.change(dias, { target: { value: "-3\n" } });
    expect(dias.value).toBe("-3\n");
    fireEvent.change(dias, { target: { value: "-3\ntres" } });
    fireEvent.change(ventana, { target: { value: '{"day": 0}' } });
    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));
    expect(await screen.findByText("Escribe un número por línea.")).toBeTruthy();
    expect(screen.getByText("El JSON no es válido.")).toBeTruthy();
    fireEvent.change(dias, { target: { value: "-3\n7\n" } });
    fireEvent.change(ventana, { target: { value: '[{"day": 1}]' } });
    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(JSON.parse(String(init.body)).values).toEqual({ ventana: [{ day: 1 }], dias: [-3, 7] });
  });

  it("muestra los errores por campo y el mensaje del backend", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => respuesta(422, { error: { message: "Revisa los campos marcados.", fields: { nombre: "Ya existe." } } })),
    );
    const onSaved = renderFormulario();

    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));

    expect(await screen.findByText("Ya existe.")).toBeTruthy();
    expect(screen.getByText("Revisa los campos marcados.")).toBeTruthy();
    expect(onSaved).not.toHaveBeenCalled();
  });

  it("al guardar bien confirma, refresca y avisa a quien lo usa", async () => {
    const fetchMock = vi.fn(() => respuesta(200, { ok: true }));
    vi.stubGlobal("fetch", fetchMock);
    const onSaved = renderFormulario();

    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));

    expect(await screen.findByText("Configuración guardada.")).toBeTruthy();
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect(refresh).toHaveBeenCalledTimes(1);
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(JSON.parse(String(init.body)).values.nombre).toBe("Tienda de prueba");
  });

  it("valida en español sin la burbuja nativa del navegador (HU-UX-13)", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const { container } = render(
      <JsonSchemaForm
        resourcePath="/api/prueba"
        schema={{
          type: "object",
          required: ["nombre"],
          properties: {
            nombre: { type: "string", title: "Nombre del negocio" },
            dias_tolerancia: { type: "integer", title: "Días de tolerancia de cobro", minimum: 0, maximum: 30 },
          },
        }}
        initialValues={{ nombre: "", dias_tolerancia: -1 }}
        configuredSecrets={[]}
      />,
    );

    // Sin `noValidate` el navegador frena el envío con su burbuja (en inglés) y el panel nunca valida.
    expect(container.querySelector("form")?.noValidate).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));

    expect(await screen.findByText("«Nombre del negocio» es obligatorio.")).toBeTruthy();
    expect(screen.getByText("«Días de tolerancia de cobro» debe estar entre 0 y 30.")).toBeTruthy();
    // Aviso rojo del kit (con ícono y botón de cierre), no solo el texto junto al campo.
    expect(getToasts().some((t) => t.kind === "error" && /Revisa los campos marcados/.test(t.message))).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("un select obligatorio sin valor muestra «Elige una opción» y avisa si no se elige", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    render(
      <JsonSchemaForm
        resourcePath="/api/prueba"
        schema={{
          type: "object",
          required: ["canal"],
          properties: { canal: { type: "string", title: "Canal", enum: ["whatsapp", "web"] } },
        }}
        initialValues={{}}
        configuredSecrets={[]}
      />,
    );

    expect((screen.getByLabelText(/Canal/) as HTMLSelectElement).selectedOptions[0].textContent).toBe("Elige una opción");
    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));

    expect(await screen.findByText("«Canal» es obligatorio.")).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("no tiene violaciones graves de accesibilidad", async () => {
    renderFormulario();
    expect(await violacionesGraves(document.body)).toEqual([]);
  });
});
