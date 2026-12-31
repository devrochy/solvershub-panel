// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";

import { PerfilForm } from "@/app/(app)/profile/_components/perfil-form";
import type { Me } from "@/lib/api/types";
import { me as meBase } from "@/lib/testing/fixtures";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh, replace: vi.fn(), push: vi.fn() }),
  usePathname: () => "/profile",
}));

const fetchMock = vi.fn();

beforeEach(() => {
  refresh.mockReset();
  fetchMock.mockReset();
  fetchMock.mockImplementation(async () => new Response("{}", { status: 200 }));
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(cleanup);

const ME: Me = {
  ...meBase,
  email: "ana@demo.local",
  username: "ana.perez",
  nombre: "Ana Pérez",
  telefono: "+57 300 123 4567",
  avatar_url: null,
};

describe("perfil propio", () => {
  it("muestra los datos actuales y guarda el perfil", async () => {
    render(<PerfilForm me={ME} />);
    expect((screen.getByLabelText("Nombre completo") as HTMLInputElement).value).toBe("Ana Pérez");
    expect((screen.getByLabelText("Usuario") as HTMLInputElement).value).toBe("ana.perez");
    // ACP-04/05: el correo no es un campo; va fijo en la sección «Acceso», con la contraseña y los equipos.
    expect(screen.queryByLabelText("Correo")).toBeNull();
    const acceso = screen.getByRole("heading", { name: "Acceso" }).closest("section")!;
    expect(acceso.textContent).toMatch(/No se puede cambiar/);
    expect(screen.getByRole("heading", { name: "Tus datos" })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Cambiar contraseña/ })).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Nombre completo"), { target: { value: "Ana María Pérez" } });
    fireEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));

    await waitFor(() => {
      const llamada = fetchMock.mock.calls.find(
        ([url, init]) => String(url).includes("/api/profile") && init?.method === "PATCH",
      );
      expect(llamada).toBeTruthy();
      const body = JSON.parse(String(llamada?.[1]?.body));
      expect(body.nombre).toBe("Ana María Pérez");
      expect(body.telefono).toBe("+57 300 123 4567");
      expect(body.username).toBe("ana.perez");
    });
    await waitFor(() => expect(refresh).toHaveBeenCalled());
  });

  it("valida y cambia la contraseña en la modal", async () => {
    render(<PerfilForm me={ME} />);
    fireEvent.click(screen.getByRole("button", { name: "Cambiar contraseña" }));
    const dialogo = await screen.findByRole("dialog");

    fireEvent.change(within(dialogo).getByLabelText(/Contraseña actual/), { target: { value: "clave-vieja" } });
    fireEvent.change(within(dialogo).getByLabelText(/Contraseña nueva/), { target: { value: "clave-nueva-1" } });
    fireEvent.change(within(dialogo).getByLabelText(/Repite la contraseña nueva/), { target: { value: "otra-distinta" } });
    fireEvent.click(within(dialogo).getByRole("button", { name: "Guardar contraseña" }));
    expect(await within(dialogo).findByText(/no coinciden/)).toBeTruthy();

    fireEvent.change(within(dialogo).getByLabelText(/Repite la contraseña nueva/), { target: { value: "clave-nueva-1" } });
    fireEvent.click(within(dialogo).getByRole("button", { name: "Guardar contraseña" }));

    await waitFor(() => {
      const llamada = fetchMock.mock.calls.find(
        ([url, init]) => String(url).includes("/api/profile/password") && init?.method === "POST",
      );
      expect(llamada).toBeTruthy();
      const body = JSON.parse(String(llamada?.[1]?.body));
      expect(body).toEqual({ actual: "clave-vieja", nueva: "clave-nueva-1" });
    });
  });
});

describe("Acceso en el perfil (ACP-05)", () => {
  it("«Tus equipos» lleva a Seguridad solo a quien puede verla", () => {
    const dueno = { ...ME, role: "admin", tenant: { ...ME.tenant!, role: "owner" }, permissions: {} } as Me;
    const { unmount } = render(<PerfilForm me={dueno} />);
    expect(screen.getByRole("link", { name: "Ver en Seguridad" }).getAttribute("href")).toBe("/security");
    unmount();
    const colaborador = { ...ME, role: "admin", tenant: { ...ME.tenant!, role: "colaborador" }, permissions: { conversations: "write" } } as Me;
    render(<PerfilForm me={colaborador} />);
    expect(screen.queryByRole("link", { name: "Ver en Seguridad" })).toBeNull();
  });
});
