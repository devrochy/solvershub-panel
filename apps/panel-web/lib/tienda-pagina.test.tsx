// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";

import PaginaTienda from "@/app/(app)/commerce/store/page";
import { FeedbackProviders } from "@/components/ui/providers";
import { violacionesGraves } from "@/lib/testing/axe";
import { RESPUESTAS } from "@/lib/testing/fixtures";
import { resolverServidor } from "@/lib/testing/servidor";
import { tiendaInicial, type Config, type DetalleDeVersion, type Tienda } from "@/lib/tienda";
import { resetToasts } from "@/lib/toast-store";
import { conTextos } from "@/lib/testing/textos";

const refresh = vi.fn();
let respuestas: Record<string, unknown> = {};

vi.mock("@/lib/api/server", async (original) => ({
  ...(await original<typeof import("@/lib/api/server")>()),
  getBusinessTimezone: async () => "America/Bogota",
  apiFetch: vi.fn(async (ruta: string) => {
    const data = respuestas[ruta.split("?")[0]];
    return data === undefined ? { ok: false, status: 404, error: `Sin fixture para ${ruta}` } : { ok: true, status: 200, data };
  }),
}));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => undefined, getAll: () => [], has: () => false }),
  headers: async () => new Headers(),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh, replace: vi.fn(), push: vi.fn(), prefetch: vi.fn(), back: vi.fn() }),
  usePathname: () => "/commerce/store",
  useSearchParams: () => new URLSearchParams(),
  redirect: vi.fn(),
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

const version = (n: number, config: Config, publicada: string | null = null): DetalleDeVersion => ({
  id: `0000000${n}-1111-4111-8111-111111111111`, number: n, origin: "manual", base_version_id: null, created_by: null,
  created_at: "2026-12-01T15:00:00Z", first_published_at: publicada, config,
});
const CONFIG: Config = conTextos(() => ({
  ...tiendaInicial("Alba Café"),
  bloques: [
    { tipo: "portada", visible: true, titulo: "Café de origen" },
    { tipo: "preguntas", visible: true, preguntas: [{ pregunta: "¿Hacen envíos?", respuesta: "Sí." }] },
    { tipo: "pie", visible: true },
  ],
}));
const PUBLICADA: Tienda = {
  enabled: true, included_in_plan: true, status: "publicada", lock_version: 4, asistente_visible: false, draft: null,
  published: version(2, CONFIG, "2026-12-10T15:00:00Z"), published_at: "2026-12-10T15:00:00Z", subdominio: "alba-cafe", url: "https://alba-cafe.ejemplo.site",
};
const BORRADOR: Tienda = { ...PUBLICADA, status: "borrador", lock_version: 1, draft: version(1, CONFIG), published: null, published_at: null, subdominio: null, url: null };

const fetchMock = vi.fn();
const json = (cuerpo: unknown, status = 200) => new Response(JSON.stringify(cuerpo), { status, headers: { "Content-Type": "application/json" } });
const llamada = (metodo: string, ruta: string) => {
  const c = fetchMock.mock.calls.find(([u, i]) => String(u).startsWith(`/api/pack/commerce/tienda${ruta}`) && (i?.method ?? "GET") === metodo);
  return c && { url: String(c[0]), cuerpo: c[1]?.body ? JSON.parse(c[1].body) : undefined };
};

async function abrir(tienda: Tienda, permiso: "write" | "read" = "write") {
  const me = RESPUESTAS["/admin/me"] as Record<string, unknown>;
  respuestas = {
    ...RESPUESTAS,
    "/admin/me": { ...me, role: "colaborador", permissions: { pack_commerce: permiso } },
    "/pack/commerce/tienda": tienda,
    "/pack/commerce/tienda/versiones": { items: [version(2, CONFIG, "2026-12-10T15:00:00Z"), version(1, CONFIG, "2026-12-02T15:00:00Z")], next_before: null },
  };
  return render(<FeedbackProviders>{await resolverServidor(await PaginaTienda())}</FeedbackProviders>);
}
const boton = (nombre: string | RegExp) => screen.getByRole("button", { name: nombre });
const parte = (nombre: string) => fireEvent.click(within(screen.getByRole("group", { name: "Partes de la tienda" })).getByText(nombre));

beforeAll(() => {
  window.matchMedia ??= ((query: string) => ({
    matches: false, media: query, onchange: null, addListener: () => undefined, removeListener: () => undefined,
    addEventListener: () => undefined, removeEventListener: () => undefined, dispatchEvent: () => false,
  })) as typeof window.matchMedia;
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});
beforeEach(() => {
  refresh.mockClear();
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  resetToasts();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Ventas › Tienda (HU-TDA-11)", () => {
  it("apagada por la plataforma, la página no existe", async () => {
    await expect(abrir({ ...PUBLICADA, enabled: false })).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("sin tienda, la crea con lo mínimo", async () => {
    await abrir({ ...BORRADOR, status: "sin_crear", lock_version: 0, draft: null });
    fetchMock.mockResolvedValue(json(BORRADOR));
    fireEvent.click(boton("Crear mi tienda"));
    await waitFor(() => expect(refresh).toHaveBeenCalled());
    const { cuerpo } = llamada("PUT", "/borrador")!;
    expect(cuerpo.lock_version).toBe(0);
    expect(cuerpo.config.bloques.map((b: { tipo: string }) => b.tipo)).toEqual(["portada", "cuadricula", "contacto", "pie"]);
  });

  it("guarda lo cambiado con la versión leída y sin tocar lo público", async () => {
    await abrir(PUBLICADA);
    expect(boton("Guardar")).toHaveProperty("disabled", true);
    fireEvent.change(screen.getByLabelText(/^Nombre/), { target: { value: "Alba" } });
    fetchMock.mockResolvedValue(json({ ...PUBLICADA, lock_version: 5, draft: version(3, { ...CONFIG, marca: { nombre: "Alba" } }) }));
    fireEvent.click(boton("Guardar"));
    await screen.findByText("Hay cambios sin publicar");
    expect(llamada("PUT", "/borrador")!.cuerpo).toMatchObject({ lock_version: 4, config: { marca: { nombre: "Alba" } } });
    expect(llamada("POST", "/publicar")).toBeUndefined();
  });

  it("un color que no se lee se corrige con el propuesto", async () => {
    await abrir(PUBLICADA);
    fireEvent.change(screen.getByLabelText("Texto"), { target: { value: "#eeeeee" } });
    fetchMock.mockResolvedValue(json({ error: "Hay colores que no se leen.", code: "contraste_insuficiente", details: { colores: [{ campo: "config.tema.colores.texto", actual: 1.1, propuesto: "#707070" }] } }, 422));
    fireEvent.click(boton("Guardar"));
    fireEvent.click(await screen.findByRole("button", { name: "Usar #707070" }));
    expect(screen.getByLabelText("Texto")).toHaveProperty("value", "#707070");
    expect(screen.queryByText("No se lee bien. Elige otro color.")).toBeNull();
  });

  it("un error de una sección abre esa sección", async () => {
    await abrir(PUBLICADA);
    parte("Secciones");
    fireEvent.change(screen.getByLabelText(/^Título/, { selector: "#s0-titulo" }), { target: { value: "mira www.x.co" } });
    parte("Marca");
    fetchMock.mockResolvedValue(json({ error: "Revisa los campos.", code: "validation_error", fields: { "config.bloques.0.portada.titulo": "No se admiten enlaces." } }, 422));
    fireEvent.click(boton("Guardar"));
    const campo = await screen.findByText("No se admiten enlaces.");
    expect(campo.closest("details")).toHaveProperty("open", true);
  });

  it("baja y oculta secciones", async () => {
    await abrir(PUBLICADA);
    parte("Secciones");
    fireEvent.click(boton("Bajar Portada"));
    fireEvent.click(screen.getByRole("switch", { name: "Mostrar Pie de página" }));
    fetchMock.mockResolvedValue(json(PUBLICADA));
    fireEvent.click(boton("Guardar"));
    await waitFor(() => expect(llamada("PUT", "/borrador")).toBeDefined());
    const bloques = llamada("PUT", "/borrador")!.cuerpo.config.bloques;
    expect(bloques.map((b: { tipo: string }) => b.tipo)).toEqual(["preguntas", "portada", "pie"]);
    expect(bloques[2].visible).toBe(false);
  });

  it("la vista previa guarda antes y abre lo guardado en la pestaña del clic", async () => {
    const pestana = { opener: {}, location: { href: "" }, close: vi.fn() };
    vi.spyOn(window, "open").mockReturnValue(pestana as unknown as Window);
    await abrir(PUBLICADA);
    fireEvent.change(screen.getByLabelText(/^Nombre/), { target: { value: "Alba" } });
    const nueva = version(3, { ...CONFIG, marca: { nombre: "Alba" } });
    fetchMock.mockImplementation(async (url: string) => (url.endsWith("/vista-previa") ? json({ url: "https://vista-previa.ejemplo.site/t", expires_at: "2026-12-30T16:00:00Z" }, 201) : json({ ...PUBLICADA, lock_version: 5, draft: nueva })));
    fireEvent.click(boton("Vista previa"));
    await waitFor(() => expect(pestana.location.href).toBe("https://vista-previa.ejemplo.site/t"));
    expect(llamada("POST", `/versiones/${nueva.id}/vista-previa`)).toBeDefined();
    expect(pestana.opener).toBeNull();
  });

  it("si el navegador bloquea la pestaña, deja el enlace a mano", async () => {
    vi.spyOn(window, "open").mockReturnValue(null);
    await abrir(PUBLICADA);
    fetchMock.mockResolvedValue(json({ url: "https://vista-previa.ejemplo.site/t", expires_at: "x" }, 201));
    fireEvent.click(boton("Vista previa"));
    expect(await screen.findByRole("link", { name: "Abrir vista previa" })).toHaveProperty("href", "https://vista-previa.ejemplo.site/t");
  });

  it("la primera publicación confirma la dirección y publica la versión guardada", async () => {
    await abrir(BORRADOR);
    fetchMock.mockImplementation(async (url: string) =>
      url.includes("/subdominio/disponible")
        ? json({ subdominio: "alba-cafe", url: "https://alba-cafe.ejemplo.site", disponible: true, alternativas: [] })
        : json({ ...PUBLICADA, published: version(1, CONFIG, "2026-12-30T15:00:00Z") }),
    );
    fireEvent.click(boton("Publicar"));
    const dialogo = await screen.findByRole("dialog");
    const publicar = within(dialogo).getByRole("button", { name: "Publicar" });
    expect(publicar).toHaveProperty("disabled", true);
    await within(dialogo).findByText("Queda así: https://alba-cafe.ejemplo.site", undefined, { timeout: 2000 });
    fireEvent.click(publicar);
    await screen.findByText("Publicada");
    expect(llamada("POST", "/publicar")!.cuerpo).toEqual({ version_id: BORRADOR.draft!.id, subdominio: "alba-cafe", lock_version: 1 });
  });

  it("publicar sin el texto de datos personales avisa que no recibirá pedidos (A-08)", async () => {
    const con = { ...CONFIG, politicas: { datos_personales: "Usamos tus datos para el pedido." } };
    await abrir({ ...PUBLICADA, draft: version(3, CONFIG) });
    fireEvent.click(boton("Publicar"));
    expect(within(await screen.findByRole("dialog")).getByText(/no recibirá pedidos/)).toBeTruthy();
    cleanup();
    await abrir({ ...PUBLICADA, draft: version(3, con) });
    fireEvent.click(boton("Publicar"));
    expect(within(await screen.findByRole("dialog")).queryByText(/no recibirá pedidos/)).toBeNull();
  });

  it("pausar pide confirmación y volver publica la versión elegida", async () => {
    await abrir(PUBLICADA);
    fetchMock.mockResolvedValue(json({ ...PUBLICADA, status: "pausada", lock_version: 5 }));
    fireEvent.click(boton("Pausar"));
    const aviso = await screen.findByRole("alertdialog");
    expect(fetchMock).not.toHaveBeenCalled();
    fireEvent.click(within(aviso).getByRole("button", { name: "Pausar" }));
    await screen.findByText("Pausada");

    parte("Anteriores");
    fetchMock.mockResolvedValue(json({ ...PUBLICADA, lock_version: 6 }));
    fireEvent.click(boton(/^Volver a la publicación del 02\/12\/2026/));
    fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Volver a esta" }));
    await waitFor(() => expect(llamada("POST", "/publicar")!.cuerpo).toEqual({ version_id: version(1, CONFIG).id, lock_version: 5 }));
  });

  it("si otra persona la cambió, no pisa nada y ofrece cargar lo último", async () => {
    await abrir(PUBLICADA);
    fireEvent.change(screen.getByLabelText(/^Nombre/), { target: { value: "Alba" } });
    fetchMock.mockResolvedValueOnce(json({ error: "La tienda cambió.", code: "tienda_cambio" }, 409));
    fireEvent.click(boton("Guardar"));
    const ultimo = await screen.findByRole("button", { name: "Descartar lo mío y ver lo último" });
    expect(screen.getByLabelText(/^Nombre/)).toHaveProperty("value", "Alba");
    fetchMock.mockResolvedValueOnce(json({ ...PUBLICADA, lock_version: 9 }));
    fireEvent.click(ultimo);
    await waitFor(() => expect(screen.getByLabelText(/^Nombre/)).toHaveProperty("value", "Alba Café"));
  });

  it("siempre queda una forma de entrega", async () => {
    await abrir(PUBLICADA);
    parte("Ajustes");
    fireEvent.click(screen.getByRole("switch", { name: "Domicilio" }));
    expect(screen.getByRole("switch", { name: "Recoger en tu negocio" })).toHaveProperty("disabled", true);
  });

  it("sin plan se edita pero no se publica, y dice cuándo se cierra", async () => {
    await abrir({ ...PUBLICADA, included_in_plan: false, draft: version(3, CONFIG), ineligible_since: "2026-12-10T15:00:00Z" });
    expect(screen.getByText(/se cierra al público el 09\/01\/2027/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Publicar" })).toBeNull();
    expect(boton("Vista previa")).toBeTruthy();
  });

  it("en solo lectura no hay botones que cambien nada", async () => {
    await abrir({ ...PUBLICADA, draft: version(3, CONFIG) }, "read");
    for (const n of ["Guardar", "Publicar", "Pausar", "Vista previa"]) expect(screen.queryByRole("button", { name: n })).toBeNull();
    parte("Secciones");
    expect(screen.queryByRole("switch")).toBeNull();
    parte("Anteriores");
    expect(screen.queryByRole("button", { name: /^Volver/ })).toBeNull();
  });

  it("sin problemas graves de accesibilidad en cada parte", async () => {
    const { container } = await abrir(PUBLICADA);
    for (const p of ["Marca", "Secciones", "Ajustes", "Anteriores"]) {
      parte(p);
      expect(await violacionesGraves(container)).toEqual([]);
    }
  }, 20_000);
});
