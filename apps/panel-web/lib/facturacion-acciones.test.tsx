// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

import { AccionesDeComprobante } from "@/app/(app)/facturacion/_components/acciones";
import { FormularioDeFacturacion } from "@/app/(app)/facturacion/_components/formulario";
import { FeedbackProviders } from "@/components/ui/providers";
import type { AjustesDeFacturacion } from "@/lib/facturacion";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh, prefetch: vi.fn(), back: vi.fn() }),
}));

const fetchMock = vi.fn();

beforeEach(() => {
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  fetchMock.mockReset();
  refresh.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function acciones(lista: string[], faltantes: string[] = []) {
  return render(
    <FeedbackProviders>
      <AccionesDeComprobante id="f-1" acciones={lista} faltantes={faltantes} cliente="Ana Pérez" />
    </FeedbackProviders>,
  );
}

describe("AccionesDeComprobante", () => {
  it("dibuja solo lo que el servidor dice que aplica", () => {
    acciones(["approve", "discard"]);
    expect(screen.getByRole("button", { name: /Aprobar y emitir/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Descartar/ })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Reintentar/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Reenviar/ })).toBeNull();
  });

  it("aprobar llama a la ruta de aprobación del comprobante", async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ status: "emitiendo" }), { status: 200 }));
    acciones(["approve"]);
    fireEvent.click(screen.getByRole("button", { name: /Aprobar y emitir/ }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    expect(fetchMock.mock.calls[0][0]).toBe("/api/pack/invoicing/invoices/f-1/approve");
    expect(fetchMock.mock.calls[0][1].method).toBe("POST");
  });

  it("descartar pide un motivo de al menos 3 caracteres y lo manda", async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ status: "descartada" }), { status: 200 }));
    acciones(["discard"]);
    fireEvent.click(screen.getByRole("button", { name: /Descartar/ }));
    const confirmar = screen.getAllByRole("button", { name: "Descartar" }).at(-1) as HTMLButtonElement;
    expect(confirmar.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText(/Motivo/), { target: { value: "Pedido duplicado" } });
    expect(confirmar.disabled).toBe(false);
    fireEvent.click(confirmar);
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ reason: "Pedido duplicado" });
  });

  it("un 409 pide recargar en vez de reintentar solo", async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ error: "x" }), { status: 409 }));
    acciones(["approve"]);
    fireEvent.click(screen.getByRole("button", { name: /Aprobar y emitir/ }));
    await waitFor(() => expect(screen.getByText(/recarga la página/)).toBeTruthy());
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("completar datos manda solo los campos escritos", async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ status: "pendiente_aprobacion" }), { status: 200 }));
    acciones(["complete_data"], ["email"]);
    fireEvent.click(screen.getByRole("button", { name: /Completar datos/ }));
    fireEvent.change(screen.getByLabelText("Correo"), { target: { value: "ana@correo.test" } });
    fireEvent.click(screen.getByRole("button", { name: "Guardar datos" }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    expect(fetchMock.mock.calls[0][0]).toBe("/api/pack/invoicing/invoices/f-1/data");
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ email: "ana@correo.test" });
  });

  it("completar datos deja elegir el tipo de documento y dice qué falta con palabras", async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ status: "pendiente_aprobacion" }), { status: 200 }));
    acciones(["complete_data"], ["tax_id_type", "tax_id", "contact"]);
    fireEvent.click(screen.getByRole("button", { name: /Completar datos/ }));
    expect(screen.getByText("Para emitir este comprobante falta: tipo de documento, número de documento, correo o teléfono.")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Tipo de documento"), { target: { value: "cc" } });
    fireEvent.change(screen.getByLabelText("Número de documento"), { target: { value: "1020304050" } });
    fireEvent.click(screen.getByRole("button", { name: "Guardar datos" }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ tax_id_type: "cc", tax_id: "1020304050" });
  });
});

const ajustes: AjustesDeFacturacion = {
  id: null,
  enabled: false,
  mode: "aprobar",
  tax_id_type: "nit",
  tax_id: "900123456-7",
  legal_name: "Tienda Aurora SAS",
  tax_regime: "responsable_de_iva",
  address: "Calle 10 # 5-20",
  billing_email: "facturas@aurora.test",
  prefix: "FV",
  vat_responsible: true,
  vat_rate: "19",
  provider: "simulado",
  credential_hints: { api_key: "1234" },
  allow_final_consumer: false,
  data_deadline_hours: 72,
  delivery_message: null,
  missing: [],
  document_kind: "factura_electronica",
};

describe("FormularioDeFacturacion", () => {
  function montar(puedeEncender: boolean) {
    return render(
      <FeedbackProviders>
        <FormularioDeFacturacion ajustes={ajustes} puedeEncender={puedeEncender} />
      </FeedbackProviders>,
    );
  }

  it("nunca muestra la clave guardada, solo sus últimos caracteres", () => {
    montar(false);
    expect(screen.getByText(/Guardada: …1234/)).toBeTruthy();
    expect((screen.getByLabelText("Clave de API") as HTMLInputElement).value).toBe("");
  });

  it("encender y apagar solo se ofrece al admin de plataforma", () => {
    montar(false);
    expect(screen.queryByRole("button", { name: /Encender facturación/ })).toBeNull();
    cleanup();
    montar(true);
    expect(screen.getByRole("button", { name: /Encender facturación/ })).toBeTruthy();
  });

  it("guardar sin tocar la clave no la manda; escribirla la manda", async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify(ajustes), { status: 200 }));
    montar(false);
    fireEvent.click(screen.getByRole("button", { name: "Guardar configuración" }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).credentials).toBeUndefined();

    fireEvent.change(screen.getByLabelText("Clave de API"), { target: { value: "clave-nueva-9999" } });
    fireEvent.click(screen.getByRole("button", { name: "Guardar configuración" }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    expect(JSON.parse(fetchMock.mock.calls[1][1].body).credentials).toEqual({ api_key: "clave-nueva-9999" });
  });
});
