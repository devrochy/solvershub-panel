// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

import { FormasDePagoDelAgente } from "@/components/domain/agentes/formas-de-pago-del-agente";
import { FeedbackProviders } from "@/components/ui/providers";
import type { TipoDePago } from "@/lib/tipos-de-pago";
import { formasDesde, idsDeLasElegidas, sePuedeEncender } from "@/lib/formas-de-pago";
import { violacionesGraves } from "@/lib/testing/axe";
import { conTextos } from "@/lib/testing/textos";

// SPEC-48, HU-COM-21: formas de pago del agente en Personalizar › Habilidades.

const SIN_CONFIGURAR = conTextos(() => formasDesde([], []));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function montar(puedeEditar = true) {
  return render(
    <FeedbackProviders>
      <FormasDePagoDelAgente agenteId="a-1" puedeEditar={puedeEditar} />
    </FeedbackProviders>,
  );
}

describe("formas de pago por método (desde los tipos)", () => {
  const items = [
    { id: "ce", kind: "contra_entrega", nombre: "Contra entrega", enabled: true, is_default: false, position: 0, instructions: "", config: {} },
    { id: "tr", kind: "transferencia", nombre: "Bancolombia", enabled: true, is_default: false, position: 1, instructions: "", config: { proof_required: false } },
    { id: "l1", kind: "pago_en_linea", nombre: "Wompi A", enabled: true, is_default: true, position: 2, instructions: "", config: { cuenta_id: "c1" } },
    { id: "l2", kind: "pago_en_linea", nombre: "Wompi B", enabled: true, is_default: false, position: 3, instructions: "", config: { cuenta_id: "c2" } },
  ] as TipoDePago[];

  it("un método se ofrece si el agente tiene algún tipo suyo; sin tipos en el negocio avisa qué falta", () => {
    const f = formasDesde(items.slice(0, 2), ["ce"]);
    expect(f.forms.map((x) => [x.method, x.estado])).toEqual([
      ["efectivo_contraentrega", "activa"],
      ["transferencia", "apagada"],
      ["pago_en_linea", "apagada"],
    ]);
    expect(f.forms[2].falta).toMatch(/Wompi/);
    expect(f.pago_en_linea_disponible).toBe(false);
    expect(sePuedeEncender(f, "transferencia")).toBe(true);
    expect(sePuedeEncender(f, "pago_en_linea")).toBe(false);
    expect(formasDesde([], []).forms.every((x) => !x.enabled && x.falta !== "")).toBe(true);
  });

  it("el comprobante se pide si algún tipo de transferencia ofrecido lo pide", () => {
    expect(formasDesde(items, ["tr"]).transfer_proof_required).toBe(false);
    expect(formasDesde([{ ...items[1], config: {} }], ["tr"]).transfer_proof_required).toBe(true);
  });

  it("los ids al encender o apagar un método: conserva, suma el predeterminado en línea y quita todo lo apagado", () => {
    const f = formasDesde(items, ["ce", "l2"]);
    expect(idsDeLasElegidas(f, {})).toEqual(["ce", "l2"]);
    expect(idsDeLasElegidas(f, { transferencia: true })).toEqual(["ce", "tr", "l2"]);
    expect(idsDeLasElegidas(f, { pago_en_linea: false, efectivo_contraentrega: false })).toEqual([]);
    expect(idsDeLasElegidas(formasDesde(items, ["ce"]), { pago_en_linea: true })).toEqual(["ce", "l1"]);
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
    montar(false);
    await screen.findByLabelText("Bancolombia");
    expect(screen.queryByRole("button", { name: /guardar formas de pago/i })).toBeNull();
    expect(screen.getByLabelText("Bancolombia").hasAttribute("disabled") || screen.getByLabelText("Bancolombia").getAttribute("data-disabled") !== null).toBe(true);
  });
});
