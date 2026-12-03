// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

import { TiposDePagoDelNegocio } from "@/components/domain/pagos/tipos-de-pago";
import { FeedbackProviders } from "@/components/ui/providers";
import type { PaymentAccount } from "@/lib/api/types";
import type { TiposDePago } from "@/lib/tipos-de-pago";

// ADR-0220: tipos de pago del negocio en Configuración › Pagos.

const CE = { id: "ce", kind: "contra_entrega", nombre: "Contra entrega", enabled: true, is_default: false, position: 0, instructions: "", config: {} } as const;
const cuenta = { id: "c1", name: "Principal", sandbox: true, public_key: "pub", agent_ids: [], events_url: "x" } as unknown as PaymentAccount;

function inicial(extra: TiposDePago["items"] = [], limite: number | null = 2): TiposDePago {
  return {
    items: [CE, ...extra],
    kinds: [
      { kind: "contra_entrega", nombre: "Contra entrega", cuenta_para_el_tope: false, requiere_config: false },
      { kind: "transferencia", nombre: "Pago con transferencia", cuenta_para_el_tope: true, requiere_config: true },
      { kind: "pago_en_linea", nombre: "Pago en línea", cuenta_para_el_tope: true, requiere_config: true },
    ],
    uso: { usados: extra.length, limite },
  };
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function montar(datos: TiposDePago, puedeEditar = true) {
  return render(
    <FeedbackProviders>
      <TiposDePagoDelNegocio inicial={datos} cuentas={[cuenta]} puedeEditar={puedeEditar} />
    </FeedbackProviders>,
  );
}

describe("tipos de pago del negocio", () => {
  it("agrega una transferencia con su cuenta y vuelve a leer la lista", async () => {
    const llamadas: { url: string; method: string; body?: string }[] = [];
    const nueva = { id: "t1", kind: "transferencia", nombre: "Bancolombia", enabled: true, is_default: false, position: 1, instructions: "", config: { entity: "Bancolombia", accountNumber: "123" } };
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        const method = init?.method ?? "GET";
        llamadas.push({ url, method, body: init?.body as string | undefined });
        if (method === "POST") return { ok: true, status: 201, json: async () => nueva };
        return { ok: true, status: 200, json: async () => inicial([nueva as never]) };
      }),
    );
    montar(inicial());
    fireEvent.click(screen.getByRole("button", { name: /agregar pago con transferencia/i }));
    fireEvent.click(screen.getByRole("button", { name: /^guardar$/i }));
    expect(await screen.findByText(/ponle un nombre/i)).toBeTruthy(); // nada se envía incompleto
    expect(llamadas).toHaveLength(0);
    fireEvent.change(screen.getByLabelText("Nombre"), { target: { value: "Bancolombia" } });
    fireEvent.change(screen.getByLabelText("Banco o entidad"), { target: { value: "Bancolombia" } });
    fireEvent.change(screen.getByLabelText("Número de cuenta"), { target: { value: "123" } });
    fireEvent.click(screen.getByRole("button", { name: /^guardar$/i }));
    await waitFor(() => expect(screen.getByText("N° 123", { exact: false })).toBeTruthy());
    const post = llamadas.find((l) => l.method === "POST")!;
    expect(JSON.parse(post.body!)).toMatchObject({ kind: "transferencia", nombre: "Bancolombia", config: { accountNumber: "123", proof_required: true } });
    expect(screen.getByText(/1 de 2 tipos de pago/)).toBeTruthy();
  });

  it("el tope del plan responde 409 y se ofrece mejorar el plan", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: false,
        status: 409,
        json: async () => ({ error: { code: "plan_limit_tipos_de_pago", message: "Tu plan permite 2 tipos de pago y ya tienes 2." } }),
      })),
    );
    montar(inicial([], 2));
    fireEvent.click(screen.getByRole("button", { name: /agregar pago en línea/i }));
    fireEvent.change(screen.getByLabelText("Nombre"), { target: { value: "Wompi" } });
    fireEvent.change(screen.getByLabelText("Cuenta Wompi"), { target: { value: "c1" } });
    fireEvent.click(screen.getByRole("button", { name: /^guardar$/i }));
    expect(await screen.findByText(/permite 2 tipos de pago/)).toBeTruthy();
    expect(screen.getByRole("link", { name: /mejorar/i })).toBeTruthy();
  });

  it("sin permiso solo se lee: no hay botones para agregar ni editar", () => {
    montar(inicial(), false);
    expect(screen.queryByRole("button", { name: /agregar/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /editar/i })).toBeNull();
  });
});
