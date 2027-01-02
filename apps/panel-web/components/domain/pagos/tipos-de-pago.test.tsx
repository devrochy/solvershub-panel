// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

import { TiposDePagoDelNegocio } from "@/components/domain/pagos/tipos-de-pago";
import { FeedbackProviders } from "@/components/ui/providers";
import type { PaymentAccount } from "@/lib/api/types";
import type { TiposDePago } from "@/lib/tipos-de-pago";

// ADR-0220: tipos de pago del negocio en Configuración › Pagos.

const CE = { id: "ce", kind: "contra_entrega", nombre: "Contra entrega", enabled: true, is_default: false, position: 0, instructions: "", config: {}, tiene_qr: false } as const;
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

function montar(datos: TiposDePago, puedeEditar = true, puedeSubirQr = true) {
  return render(
    <FeedbackProviders>
      <TiposDePagoDelNegocio inicial={datos} cuentas={[cuenta]} puedeEditar={puedeEditar} puedeSubirQr={puedeSubirQr} />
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
    expect(llamadas.filter((l) => !l.url.endsWith("/catalogo"))).toHaveLength(0); // solo el catálogo de sugerencias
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
        json: async () => ({ error: "Tu plan permite 2 tipos de pago y ya tienes 2.", code: "plan_limit_tipos_de_pago", details: null }),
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

  describe("transferencia: sugerencias y QR (HU-PAG-09)", () => {
    const CATALOGO = { bancos: ["Bancolombia", "Davivienda"], billeteras: ["Nequi"], tipos_de_cuenta: ["Ahorros"], tipos_de_documento: ["CC", "NIT"] };
    const TR = { id: "t1", kind: "transferencia", nombre: "Bancolombia", enabled: true, is_default: false, position: 1, instructions: "", config: { entity: "Bancolombia", accountNumber: "123" }, tiene_qr: false } as const;
    const png = () => new File([new Uint8Array(20)], "qr.png", { type: "image/png" });
    const opciones = (c: HTMLElement) => [...c.querySelectorAll("datalist option")].map((o) => o.getAttribute("value"));

    function elegirArchivo(c: HTMLElement, archivo: File) {
      fireEvent.change(c.querySelector('input[type="file"]')!, { target: { files: [archivo] } });
    }

    beforeEach(() => {
      vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: () => "blob:local", revokeObjectURL: () => {} }));
    });

    it("ofrece bancos, billeteras, tipos de cuenta y de documento del catálogo, y envía documentType", async () => {
      const cuerpos: { url: string; method: string; body?: string }[] = [];
      vi.stubGlobal(
        "fetch",
        vi.fn(async (url: string, init?: RequestInit) => {
          const method = init?.method ?? "GET";
          cuerpos.push({ url, method, body: init?.body as string | undefined });
          if (url.endsWith("/catalogo")) return { ok: true, status: 200, json: async () => CATALOGO };
          if (method === "POST") return { ok: true, status: 201, json: async () => ({ ...TR, id: "nuevo-id" }) };
          return { ok: true, status: 200, json: async () => inicial() };
        }),
      );
      const { container } = montar(inicial());
      fireEvent.click(screen.getByRole("button", { name: /agregar pago con transferencia/i }));
      await waitFor(() => expect(opciones(container)).toContain("Nequi"));
      expect(opciones(container)).toEqual(expect.arrayContaining(["Bancolombia", "Davivienda", "Nequi", "Ahorros", "CC", "NIT"]));
      // Texto libre: una entidad fuera de la lista se acepta.
      fireEvent.change(screen.getByLabelText("Nombre"), { target: { value: "Cooperativa" } });
      fireEvent.change(screen.getByLabelText("Banco o entidad"), { target: { value: "Cooperativa del barrio" } });
      fireEvent.change(screen.getByLabelText("Número de cuenta"), { target: { value: "9" } });
      fireEvent.change(screen.getByLabelText("Tipo de documento"), { target: { value: "NIT" } });
      fireEvent.change(screen.getByLabelText("Documento del titular"), { target: { value: "900123" } });
      fireEvent.click(screen.getByRole("button", { name: /^guardar$/i }));
      await waitFor(() => expect(cuerpos.some((c) => c.method === "POST")).toBe(true));
      expect(JSON.parse(cuerpos.find((c) => c.method === "POST")!.body!).config).toMatchObject({
        entity: "Cooperativa del barrio", documentType: "NIT", holderDocument: "900123",
      });
    });

    it("si el catálogo falla, usa un respaldo y el formulario sigue funcionando", async () => {
      vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("sin red"); }));
      const { container } = montar(inicial());
      fireEvent.click(screen.getByRole("button", { name: /agregar pago con transferencia/i }));
      await waitFor(() => expect(opciones(container)).toContain("Nequi"));
      expect(opciones(container)).toContain("NIT");
      fireEvent.change(screen.getByLabelText("Banco o entidad"), { target: { value: "Otro banco" } });
      expect((screen.getByLabelText("Banco o entidad") as HTMLInputElement).value).toBe("Otro banco");
    });

    it("un QR elegido al crear se sube después de crear la cuenta", async () => {
      const orden: string[] = [];
      vi.stubGlobal(
        "fetch",
        vi.fn(async (url: string, init?: RequestInit) => {
          const method = init?.method ?? "GET";
          if (url.endsWith("/catalogo")) return { ok: true, status: 200, json: async () => CATALOGO };
          orden.push(`${method} ${url}`);
          if (method === "POST") return { ok: true, status: 201, json: async () => ({ ...TR, id: "nuevo-id" }) };
          if (method === "PUT") return { ok: true, status: 200, json: async () => ({ ...TR, id: "nuevo-id", tiene_qr: true }) };
          return { ok: true, status: 200, json: async () => inicial([{ ...TR, id: "nuevo-id", tiene_qr: true } as never]) };
        }),
      );
      const { container } = montar(inicial());
      fireEvent.click(screen.getByRole("button", { name: /agregar pago con transferencia/i }));
      fireEvent.change(screen.getByLabelText("Nombre"), { target: { value: "Bancolombia" } });
      fireEvent.change(screen.getByLabelText("Banco o entidad"), { target: { value: "Bancolombia" } });
      fireEvent.change(screen.getByLabelText("Número de cuenta"), { target: { value: "123" } });
      elegirArchivo(container, png());
      expect(await screen.findByText(/se sube al guardar la cuenta/i)).toBeTruthy();
      fireEvent.click(screen.getByRole("button", { name: /^guardar$/i }));
      await waitFor(() => expect(orden).toContain("PUT /api/pack/payments/types/nuevo-id/qr"));
      expect(orden.indexOf("POST /api/pack/payments/types")).toBeLessThan(orden.indexOf("PUT /api/pack/payments/types/nuevo-id/qr"));
    });

    it("si la subida falla tras crear, la cuenta queda guardada, se pasa a editarla y no se duplica", async () => {
      const metodos: string[] = [];
      vi.stubGlobal(
        "fetch",
        vi.fn(async (url: string, init?: RequestInit) => {
          const method = init?.method ?? "GET";
          if (url.endsWith("/catalogo")) return { ok: true, status: 200, json: async () => CATALOGO };
          metodos.push(method);
          if (method === "POST") return { ok: true, status: 201, json: async () => ({ ...TR, id: "nuevo-id" }) };
          if (method === "PUT") return { ok: false, status: 400, json: async () => ({ error: { code: "muy_grande", message: "x" } }) };
          return { ok: true, status: 200, json: async () => inicial([{ ...TR, id: "nuevo-id" } as never]) };
        }),
      );
      const { container } = montar(inicial());
      fireEvent.click(screen.getByRole("button", { name: /agregar pago con transferencia/i }));
      fireEvent.change(screen.getByLabelText("Nombre"), { target: { value: "Bancolombia" } });
      fireEvent.change(screen.getByLabelText("Banco o entidad"), { target: { value: "Bancolombia" } });
      fireEvent.change(screen.getByLabelText("Número de cuenta"), { target: { value: "123" } });
      elegirArchivo(container, png());
      fireEvent.click(screen.getByRole("button", { name: /^guardar$/i }));
      expect(await screen.findByText(/la cuenta quedó guardada.*2 MB/i)).toBeTruthy();
      expect(screen.getByText(/^Editar: /)).toBeTruthy();
      expect(metodos.filter((m) => m === "POST")).toHaveLength(1);
    });

    it("rechaza en el cliente un archivo que no es imagen, sin llamar al servidor", async () => {
      const f = vi.fn(async (url: string) => ({ ok: true, status: 200, json: async () => (url.endsWith("/catalogo") ? CATALOGO : inicial([TR as never])) }));
      vi.stubGlobal("fetch", f);
      const { container } = montar(inicial([TR as never]));
      fireEvent.click(screen.getAllByRole("button", { name: /^editar$/i })[1]);
      elegirArchivo(container, new File(["x"], "qr.pdf", { type: "application/pdf" }));
      expect(await screen.findByText(/no es un tipo admitido/i)).toBeTruthy();
      expect((f.mock.calls as unknown[][]).some(([, i]) => (i as RequestInit | undefined)?.method === "PUT")).toBe(false);
    });

    it("al reemplazar un QR muestra el motivo que da el servidor", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn(async (url: string, init?: RequestInit) => {
          if (url.endsWith("/catalogo")) return { ok: true, status: 200, json: async () => CATALOGO };
          if (init?.method === "PUT") return { ok: false, status: 400, json: async () => ({ error: { code: "formato", message: "x" } }) };
          if (url.endsWith("/qr")) return { ok: true, status: 200, json: async () => ({ url: "https://files/qr?sig=1", expires_in: 900 }) };
          return { ok: true, status: 200, json: async () => inicial([TR as never]) };
        }),
      );
      const { container } = montar(inicial([{ ...TR, tiene_qr: true } as never]));
      fireEvent.click(screen.getAllByRole("button", { name: /^editar$/i })[1]);
      expect((await screen.findByAltText(/código qr de la cuenta/i)).getAttribute("src")).toBe("https://files/qr?sig=1");
      elegirArchivo(container, png());
      expect(await screen.findByText(/debe ser una imagen PNG, JPEG o WEBP/i)).toBeTruthy();
    });

    it("quitar el QR pide confirmar y llama a DELETE", async () => {
      const metodos: string[] = [];
      vi.stubGlobal(
        "fetch",
        vi.fn(async (url: string, init?: RequestInit) => {
          const method = init?.method ?? "GET";
          if (url.endsWith("/catalogo")) return { ok: true, status: 200, json: async () => CATALOGO };
          if (url.endsWith("/qr")) {
            metodos.push(method);
            if (method === "DELETE") return { ok: true, status: 204, json: async () => ({}) };
            return { ok: true, status: 200, json: async () => ({ url: "https://files/qr?sig=1", expires_in: 900 }) };
          }
          return { ok: true, status: 200, json: async () => inicial([TR as never]) };
        }),
      );
      montar(inicial([{ ...TR, tiene_qr: true } as never]));
      fireEvent.click(screen.getAllByRole("button", { name: /^editar$/i })[1]);
      await screen.findByAltText(/código qr de la cuenta/i);
      fireEvent.click(screen.getByRole("button", { name: /quitar el código qr/i }));
      expect(metodos).not.toContain("DELETE"); // aún sin confirmar
      fireEvent.click(await screen.findByRole("button", { name: /^quitar$/i }));
      await waitFor(() => expect(metodos).toContain("DELETE"));
    });

    it("quien no es propietario ve el QR pero no puede cambiarlo", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn(async (url: string) => {
          if (url.endsWith("/catalogo")) return { ok: true, status: 200, json: async () => CATALOGO };
          if (url.endsWith("/qr")) return { ok: true, status: 200, json: async () => ({ url: "https://files/qr?sig=1", expires_in: 900 }) };
          return { ok: true, status: 200, json: async () => inicial([TR as never]) };
        }),
      );
      const { container } = montar(inicial([{ ...TR, tiene_qr: true } as never]), true, false);
      fireEvent.click(screen.getAllByRole("button", { name: /^editar$/i })[1]);
      expect(await screen.findByAltText(/código qr de la cuenta/i)).toBeTruthy();
      expect(container.querySelector('input[type="file"]')).toBeNull();
      expect(screen.queryByRole("button", { name: /quitar el código qr/i })).toBeNull();
      expect(screen.getByText(/solo el propietario/i)).toBeTruthy();
    });
  });
});
