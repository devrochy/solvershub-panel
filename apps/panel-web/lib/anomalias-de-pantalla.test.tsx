// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";

import { SeccionAgendas } from "@/app/(app)/calendar/_components/seccion-agendas";
import { InvitacionesPendientes } from "@/app/(app)/collaborators/_components/invitaciones-pendientes";
import { EnCurso } from "@/app/(app)/conversations/_components/en-curso";
import { CodigoQrDeLaCuenta } from "@/components/domain/pagos/codigo-qr";
import { FeedbackProviders } from "@/components/ui/providers";
import { dosAgendas } from "@/lib/testing/fixtures";

// Anomalías del ciclo 2027-01-01: piezas que se quedaban con un estado viejo en pantalla.

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), prefetch: vi.fn(), back: vi.fn() }),
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
}));

const fetchMock = vi.fn();
const json = (cuerpo: unknown, status = 200) => new Response(JSON.stringify(cuerpo), { status });

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("colaboradores: invitaciones pendientes (A-48)", () => {
  it("una invitación nueva aparece al refrescar la página", () => {
    const ana = { id: "1", email: "ana@example.com", rol: "member", creadaEn: null };
    const luis = { id: "2", email: "luis@example.com", rol: "member", creadaEn: null };
    const { rerender } = render(<FeedbackProviders><InvitacionesPendientes invitaciones={[ana]} /></FeedbackProviders>);
    rerender(<FeedbackProviders><InvitacionesPendientes invitaciones={[ana, luis]} /></FeedbackProviders>);
    expect(screen.getByText(/luis@example\.com/)).toBeTruthy();
  });
});

describe("conversación: «En curso» (A-06)", () => {
  it("sigue abierto mientras relee por un cambio de estado de la escalación", async () => {
    const tarea = { task_id: "t1", procedure_id: "crear_pedido", title: "Crear pedido", status: "active", in_focus: true, stage: "datos", missing: [], data: [], last_action: null };
    fetchMock.mockResolvedValueOnce(json({ tasks: [tarea] }));
    const { container, rerender } = render(<EnCurso conversationId="c1" estadoEscalacion="pending" />);
    await screen.findByText("Crear pedido");
    const detalle = container.querySelector("details")!;
    detalle.open = true;
    let responder: (r: Response) => void = () => undefined;
    fetchMock.mockReturnValueOnce(new Promise<Response>((r) => (responder = r)));
    rerender(<EnCurso conversationId="c1" estadoEscalacion="taken" />);
    expect(container.querySelector("details")).toBe(detalle);
    responder(json({ tasks: [{ ...tarea, title: "Pedido tomado" }] }));
    await screen.findByText("Pedido tomado");
    expect(container.querySelector("details")).toBe(detalle);
    expect(detalle.open).toBe(true);
  });
});

describe("formas de pago: código QR (A-38)", () => {
  it("al reemplazar la imagen pide la vista previa nueva", async () => {
    URL.createObjectURL ??= () => "blob:x";
    URL.revokeObjectURL ??= () => undefined;
    let subidas = 0;
    fetchMock.mockImplementation(async (_url: string, init?: RequestInit) => {
      if (init?.method && init.method !== "GET") {
        subidas += 1;
        return json({ id: "p1", has_qr: true });
      }
      return json({ url: `https://archivos.test/qr-${subidas}.png`, expires_in: 900 });
    });
    const { container } = render(
      <FeedbackProviders>
        <CodigoQrDeLaCuenta tipoId="p1" tieneQr puedeCambiar pendiente={null} onPendiente={vi.fn()} onCambio={vi.fn()} />
      </FeedbackProviders>,
    );
    const imagen = () => container.querySelector("img")?.getAttribute("src");
    await waitFor(() => expect(imagen()).toBe("https://archivos.test/qr-0.png"));
    fireEvent.change(container.querySelector("input[type=file]")!, { target: { files: [new File(["x"], "nuevo.png", { type: "image/png" })] } });
    await waitFor(() => expect(imagen()).toBe("https://archivos.test/qr-1.png"));
  });
});

describe("agendas: eliminar una con citas (A-39)", () => {
  it("si las citas chocan en la otra agenda, dice cuáles son en vez de repetir la pregunta", async () => {
    const choque = "Estas citas chocan en la otra agenda: Ana, 5 de enero a las 10:00.";
    fetchMock
      .mockResolvedValueOnce(json({ error: "La agenda tiene citas.", code: "agenda_con_citas" }, 409))
      .mockResolvedValueOnce(json({ error: choque, code: "citas_en_conflicto" }, 409));
    render(
      <FeedbackProviders>
        <SeccionAgendas datos={dosAgendas as Parameters<typeof SeccionAgendas>[0]["datos"]} bloqueado={false} puedeEscribir />
      </FeedbackProviders>,
    );
    const confirmar = async () => fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Eliminar" }));
    fireEvent.keyDown(screen.getAllByRole("button", { name: /^Más acciones/ })[1], { key: "Enter" });
    fireEvent.click(await screen.findByRole("menuitem", { name: "Eliminar" }));
    await confirmar();
    fireEvent.click(await screen.findByRole("button", { name: "Pasar las citas y eliminar" }));
    await confirmar();
    expect(await screen.findByText(choque)).toBeTruthy();
    expect(screen.queryByText(/elige a qué agenda/)).toBeNull();
  });
});
