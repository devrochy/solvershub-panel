// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

import { FormasDePagoDelAgente } from "@/components/domain/agentes/formas-de-pago-del-agente";
import { FeedbackProviders } from "@/components/ui/providers";
import { borradorDesde, estadoEnPantalla, problemaAlGuardar, type FormasDePago } from "@/lib/formas-de-pago";
import { violacionesGraves } from "@/lib/testing/axe";

// SPEC-48, HU-COM-21: formas de pago del agente en Personalizar › Habilidades.

function forma(method: FormasDePago["forms"][number]["method"], label: string, enabled: boolean, superpoder: string | null) {
  return { method, label, enabled, estado: enabled ? ("activa" as const) : ("apagada" as const), falta: "", instructions: "", superpoder };
}

const SIN_CONFIGURAR: FormasDePago = {
  agent_id: "a-1",
  configurada: false,
  forms: [
    forma("efectivo_contraentrega", "Contra entrega", true, null),
    forma("transferencia", "Transferencia", false, "pack_commerce.comprobar_transferencia"),
    forma("pago_en_linea", "Pago en línea", false, "pack_commerce.pago_en_linea"),
  ],
  transfer_accounts: [],
  transfer_proof_required: true,
  transfer_ocr_enabled: true,
  pago_en_linea_disponible: false,
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function montar(inicial = SIN_CONFIGURAR, puedeEditar = true) {
  return render(
    <FeedbackProviders>
      <FormasDePagoDelAgente agenteId="a-1" inicial={inicial} puedeEditar={puedeEditar} />
    </FeedbackProviders>,
  );
}

describe("reglas de las formas de pago", () => {
  it("transferencia sin cuenta completa falta configurar; con cuenta, activa", () => {
    expect(estadoEnPantalla("transferencia", true, [], false).estado).toBe("falta_configurar");
    const cuenta = { entity: "Nequi", accountType: "", accountNumber: "300", holderName: "", holderDocument: "" };
    expect(estadoEnPantalla("transferencia", true, [cuenta], false).estado).toBe("activa");
    expect(estadoEnPantalla("pago_en_linea", true, [], false).estado).toBe("falta_configurar");
    expect(estadoEnPantalla("efectivo_contraentrega", false, [], false).estado).toBe("apagada");
  });

  it("no deja guardar sin ninguna forma encendida ni con una cuenta a medias", () => {
    const b = borradorDesde(SIN_CONFIGURAR);
    expect(problemaAlGuardar(b)).toBeNull();
    expect(problemaAlGuardar({ ...b, forms: b.forms.map((f) => ({ ...f, enabled: false })) })).toMatch(/al menos una/);
    expect(problemaAlGuardar({ ...b, transfer_accounts: [{ entity: "Nequi", accountType: "", accountNumber: "", holderName: "", holderDocument: "" }] })).toMatch(/cuenta 1/);
  });
});

const TIPOS = {
  items: [
    { id: "ce", kind: "contra_entrega", nombre: "Contra entrega", enabled: true, is_default: false, position: 0, instructions: "", config: {} },
    { id: "tr", kind: "transferencia", nombre: "Bancolombia", enabled: true, is_default: false, position: 1, instructions: "", config: { entity: "Bancolombia" } },
    { id: "l1", kind: "pago_en_linea", nombre: "Wompi A", enabled: true, is_default: true, position: 2, instructions: "", config: { cuenta_id: "c1" } },
    { id: "l2", kind: "pago_en_linea", nombre: "Wompi B", enabled: true, is_default: false, position: 3, instructions: "", config: { cuenta_id: "c2" } },
  ],
  kinds: [],
  uso: { usados: 3, limite: 4 },
};

/** El servidor: tipos del negocio, selección del agente (la de por defecto) y, tras guardar, las formas recalculadas. */
function servidor(llamadas: { url: string; method: string; body?: string }[], guardar = 204) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? "GET";
      llamadas.push({ url, method, body: init?.body as string | undefined });
      const json = (cuerpo: unknown, status = 200) => ({ ok: status < 400, status, json: async () => cuerpo });
      if (url.endsWith("/payments/types")) return json(TIPOS);
      if (url.endsWith("/payment-types") && method === "GET") {
        return json({ personalizada: false, items: TIPOS.items.filter((t) => t.id !== "l2") });
      }
      if (url.endsWith("/payment-types")) {
        return guardar < 400 ? json({}, guardar) : json({ error: { message: "No se pudo." } }, guardar);
      }
      return json(SIN_CONFIGURAR);
    }),
  );
}

describe("selección de formas de pago del agente (ADR-0220)", () => {
  it("muestra los tipos del negocio con lo que ofrece hoy marcado; accesible", async () => {
    servidor([]);
    const { container } = montar();
    await screen.findByLabelText("Bancolombia");
    expect((screen.getByLabelText("Contra entrega") as HTMLElement).getAttribute("aria-checked")).toBe("true");
    expect((screen.getByLabelText("Wompi A") as HTMLElement).getAttribute("aria-checked")).toBe("true");
    expect((screen.getByLabelText("Wompi B") as HTMLElement).getAttribute("aria-checked")).toBe("false");
    expect(await violacionesGraves(container)).toEqual([]);
  });

  it("elegir otro pago en línea reemplaza al anterior y guarda la selección propia", async () => {
    const llamadas: { url: string; method: string; body?: string }[] = [];
    servidor(llamadas);
    montar();
    fireEvent.click(await screen.findByLabelText("Wompi B"));
    expect((screen.getByLabelText("Wompi A") as HTMLElement).getAttribute("aria-checked")).toBe("false");
    fireEvent.click(screen.getByRole("button", { name: /guardar formas de pago/i }));
    await waitFor(() => expect(llamadas.some((l) => l.method === "PUT")).toBe(true));
    const put = llamadas.find((l) => l.method === "PUT")!;
    expect(put.url).toBe("/api/pack/commerce/agents/a-1/payment-types");
    expect([...JSON.parse(put.body!).type_ids].sort()).toEqual(["ce", "l2", "tr"]);
  });

  it("volver a lo de por defecto borra la selección propia; no deja guardar sin nada marcado", async () => {
    const llamadas: { url: string; method: string; body?: string }[] = [];
    servidor(llamadas);
    montar();
    const ce = await screen.findByLabelText("Contra entrega");
    fireEvent.click(ce);
    fireEvent.click(screen.getByLabelText("Bancolombia"));
    fireEvent.click(screen.getByLabelText("Wompi A"));
    fireEvent.click(screen.getByRole("button", { name: /guardar formas de pago/i }));
    expect(await screen.findByText(/al menos una forma de pago/i)).toBeTruthy();
    fireEvent.click(ce);
    fireEvent.click(screen.getByLabelText("Bancolombia"));
    fireEvent.click(screen.getByLabelText("Wompi A"));
    expect(screen.getByRole("button", { name: /guardar formas de pago/i }).hasAttribute("disabled")).toBe(true); // = guardado
    expect(llamadas.some((l) => l.method === "PUT" || l.method === "DELETE")).toBe(false);
  });

  it("muestra el error del servidor y sin permiso no hay botón de guardar", async () => {
    servidor([], 409);
    montar();
    fireEvent.click(await screen.findByLabelText("Wompi B"));
    fireEvent.click(screen.getByRole("button", { name: /guardar formas de pago/i }));
    expect(await screen.findByText("No se pudo.")).toBeTruthy();
    cleanup();
    servidor([]);
    montar(SIN_CONFIGURAR, false);
    await screen.findByLabelText("Bancolombia");
    expect(screen.queryByRole("button", { name: /guardar formas de pago/i })).toBeNull();
    expect(screen.getByLabelText("Bancolombia").hasAttribute("disabled") || screen.getByLabelText("Bancolombia").getAttribute("data-disabled") !== null).toBe(true);
  });
});
