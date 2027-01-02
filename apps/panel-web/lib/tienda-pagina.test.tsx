// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";

import PaginaTienda from "@/app/(app)/commerce/store/page";
import { FeedbackProviders } from "@/components/ui/providers";
import { violacionesGraves } from "@/lib/testing/axe";
import { RESPUESTAS } from "@/lib/testing/fixtures";
import { resolverServidor } from "@/lib/testing/servidor";
import type { Ajuste, Ajustes, Diferencia } from "@/lib/tienda-ajustes";
import type { Generacion, Generaciones } from "@/lib/tienda-ia";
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
  useSearchParams: () => new URLSearchParams(window.location.search),
  redirect: vi.fn(),
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

const version = (n: number, config: Config, publicada: string | null = null): DetalleDeVersion => ({
  id: `0000000${n}-1111-4111-8111-111111111111`, number: n, origin: "manual", base_version_id: null, created_by: null,
  created_at: "2026-12-01T15:00:00Z", first_published_at: publicada, falta_ver: false, falta_aceptar: false, config,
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

async function abrir(tienda: Tienda, permiso: "write" | "read" = "write", generaciones?: Generaciones, ajustes?: Ajustes) {
  const me = RESPUESTAS["/admin/me"] as Record<string, unknown>;
  respuestas = {
    ...RESPUESTAS,
    "/admin/me": { ...me, role: "colaborador", permissions: { pack_commerce: permiso } },
    "/pack/commerce/tienda": tienda,
    "/pack/commerce/tienda/versiones": { items: [version(2, CONFIG, "2026-12-10T15:00:00Z"), version(1, CONFIG, "2026-12-02T15:00:00Z")], next_before: null },
    ...(generaciones ? { "/pack/commerce/tienda/generaciones": generaciones } : {}),
    ...(ajustes ? { "/pack/commerce/tienda/ajustes": ajustes } : {}),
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
  window.history.replaceState(null, "", "/commerce/store");
  refresh.mockClear();
  fetchMock.mockReset();
  // Abrir las preguntas mira si hay un manual leído (HU-TDA-16, `tienda-marca.test.tsx`): aquí no lo hay.
  vi.stubGlobal("fetch", (url: string, init?: RequestInit) =>
    String(url).endsWith("/tienda/marca") ? Promise.resolve(json({ error: "No existe" }, 404)) : fetchMock(url, init));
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
    fireEvent.click(boton("Empezar con la plantilla"));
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

  it("los textos para buscadores se editan y, en blanco, viajan vacíos", async () => {
    await abrir({ ...PUBLICADA, published: version(2, { ...CONFIG, buscadores: { titulo: "Café", descripcion: "Rico" } }) });
    parte("Ajustes");
    fireEvent.change(screen.getByLabelText("Descripción"), { target: { value: " " } });
    fetchMock.mockResolvedValue(json(PUBLICADA));
    fireEvent.click(boton("Guardar"));
    await waitFor(() => expect(llamada("PUT", "/borrador")!.cuerpo.config.buscadores).toEqual({ titulo: "Café", descripcion: null }));
  });

  it("sin problemas graves de accesibilidad en cada parte", async () => {
    const { container } = await abrir(PUBLICADA);
    for (const p of ["Marca", "Secciones", "Ajustes", "Anteriores"]) {
      parte(p);
      expect(await violacionesGraves(container)).toEqual([]);
    }
  }, 20_000);
});

describe("Crear la tienda con IA (HU-TDA-14)", () => {
  const G = "aaaaaaaa-1111-4111-8111-111111111111";
  const DE_LA_IA: Config = { ...CONFIG, marca: { nombre: "Alba Café", eslogan: "Café para madrugar" }, bloques: [{ tipo: "portada", visible: true, titulo: "Café recién tostado" }, CONFIG.bloques[1]] };
  const propuesta = (n: number, nombre: string, reemplazos: string[] = []) => ({
    version_id: version(n, CONFIG).id, nombre, reemplazos, textos: { eslogan: "Café para madrugar", "portada.titulo": "Café recién tostado" }, config: DE_LA_IA,
  });
  const LISTA: Generacion = {
    id: G, status: "lista", error_code: null, created_at: "2026-12-31T15:00:00Z", finished_at: "2026-12-31T15:01:00Z", creditos: 1.8, elegida: null,
    respuestas: { que_vende: "Café", a_quien: "", estilo: "natural", destacar: "", logo: null, colores: ["#6b3f1d"], tono: "", principal_fijo: false },
    propuestas: [propuesta(7, "Cálida", ["portada.texto", "algo_nuevo"]), propuesta(8, "Nocturna")],
  };
  const EN_COLA: Generacion = { ...LISTA, status: "en_cola", finished_at: null, creditos: null, propuestas: [] };
  const DATOS: Generaciones = { estimado: { creditos: 2, disponibles: 300, alcanza: true, restantes_hoy: 5 }, ultima: null, en_uso: null, deshacer: null, textos: {}, que_vende: "Café de origen", colores: ["#6b3f1d"] };
  const ELEGIDA: Tienda = { ...BORRADOR, lock_version: 2, draft: { ...version(9, DE_LA_IA), origin: "ia", falta_ver: true, falta_aceptar: true } };
  const EN_USO: Generaciones = { ...DATOS, ultima: { ...LISTA, elegida: version(7, CONFIG).id }, en_uso: { ...LISTA, elegida: version(7, CONFIG).id }, deshacer: { id: G, kind: "crear" }, textos: LISTA.propuestas[0].textos };

  it("sin tienda, primero crea la plantilla y luego abre las preguntas", async () => {
    await abrir({ ...BORRADOR, status: "sin_crear", lock_version: 0, draft: null }, "write", DATOS);
    fetchMock.mockResolvedValue(json(BORRADOR));
    fireEvent.click(boton("Crear con IA"));
    await waitFor(() => expect(refresh).toHaveBeenCalled());
    expect(llamada("PUT", "/borrador")!.cuerpo.config.marca.nombre).toBeTruthy();
    cleanup();
    await abrir(BORRADOR, "write", DATOS);
    expect(await screen.findByRole("dialog", { name: "Crear con IA" })).toBeTruthy();
  });

  it("sin plan ofrece mejorarlo; si la IA no está disponible, solo la plantilla", async () => {
    await abrir({ ...BORRADOR, status: "sin_crear", included_in_plan: false, draft: null }, "write", DATOS);
    expect(screen.queryByRole("button", { name: "Crear con IA" })).toBeNull();
    expect(screen.getByRole("link", { name: "Mejorar mi plan" })).toBeTruthy();
    cleanup();
    await abrir({ ...BORRADOR, status: "sin_crear", draft: null });
    expect(screen.queryByRole("button", { name: "Crear con IA" })).toBeNull();
  });

  it("en solo lectura no se ofrece", async () => {
    await abrir(BORRADOR, "read", DATOS);
    expect(screen.queryByRole("button", { name: "Proponer con IA" })).toBeNull();
  });

  it("dice cuánto cuesta y no gasta nada hasta confirmar", async () => {
    const { container } = await abrir(BORRADOR, "write", DATOS);
    fireEvent.click(boton("Proponer con IA"));
    const d = within(await screen.findByRole("dialog"));
    expect(d.getByText("Cuesta cerca de 2 créditos. Te quedan 300.")).toBeTruthy();
    expect(d.getByText("Hoy puedes pedir propuestas 5 veces más.")).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(await violacionesGraves(container.ownerDocument.body)).toEqual([]);
    fireEvent.click(d.getByRole("radio", { name: /^Natural/ }));
    fetchMock.mockResolvedValue(json(EN_COLA, 202));
    fireEvent.click(d.getByRole("button", { name: "Generar las propuestas" }));
    await screen.findByText("Preparando tus dos propuestas");
    expect(llamada("POST", "/generaciones")!.cuerpo).toEqual({
      respuestas: { que_vende: "Café de origen", a_quien: "", estilo: "natural", destacar: "", logo: null, colores: ["#6b3f1d"] },
      clave: expect.stringMatching(/^[0-9a-f-]{36}$/), confirmo_creditos: 2,
    });
  }, 15_000);

  it("si se corta la red, repetir usa la misma clave; con otra respuesta, una nueva", async () => {
    await abrir(BORRADOR, "write", DATOS);
    fireEvent.click(boton("Proponer con IA"));
    const generar = within(await screen.findByRole("dialog")).getByRole("button", { name: "Generar las propuestas" });
    fetchMock.mockRejectedValueOnce(new Error("sin red"));
    fireEvent.click(generar);
    await waitFor(() => expect(generar).toHaveProperty("disabled", false));
    fetchMock.mockResolvedValueOnce(json({ error: "El costo cambió. Revísalo y confirma otra vez.", code: "estimado_cambio" }, 409));
    fetchMock.mockResolvedValueOnce(json({ ...DATOS, estimado: { ...DATOS.estimado, creditos: 4 } }));
    fireEvent.click(generar);
    await screen.findByText("Cuesta cerca de 4 créditos. Te quedan 300.");
    await waitFor(() => expect(generar).toHaveProperty("disabled", false));
    fetchMock.mockResolvedValueOnce(json(EN_COLA, 202));
    fireEvent.click(generar);
    await screen.findByText("Preparando tus dos propuestas");
    const [a, b, c] = fetchMock.mock.calls.filter(([, i]) => i?.method === "POST").map(([, i]) => JSON.parse(i.body));
    expect(a.clave).toBe(b.clave);
    expect(c.clave).not.toBe(b.clave);
    expect(c.confirmo_creditos).toBe(4);
  });

  it("tras un corte del servidor, con otras respuestas pide de nuevo y no recibe lo anterior", async () => {
    await abrir(BORRADOR, "write", DATOS);
    fireEvent.click(boton("Proponer con IA"));
    const d = within(await screen.findByRole("dialog"));
    const generar = d.getByRole("button", { name: "Generar las propuestas" });
    fetchMock.mockResolvedValue(json({ error: "Sin respuesta." }, 502));
    for (const otra of [false, false, true]) {
      if (otra) fireEvent.change(d.getByLabelText(/^¿A quién le vendes/), { target: { value: "Oficinas" } });
      fireEvent.click(generar);
      await waitFor(() => expect(generar).toHaveProperty("disabled", false));
    }
    const [x, y, z] = fetchMock.mock.calls.filter(([, i]) => i?.method === "POST").map(([, i]) => JSON.parse(i.body).clave);
    expect(x).toBe(y);
    expect(z).not.toBe(y);
  });

  it("sin créditos o sin cupo hoy no se puede generar", async () => {
    await abrir(BORRADOR, "write", { ...DATOS, estimado: { creditos: 2, disponibles: 1, alcanza: false, restantes_hoy: 5 } });
    fireEvent.click(boton("Proponer con IA"));
    let d = within(await screen.findByRole("dialog"));
    expect(d.queryByRole("button", { name: "Generar las propuestas" })).toBeNull();
    expect(d.getByRole("link", { name: "Mejorar mi plan" })).toBeTruthy();
    cleanup();
    await abrir(BORRADOR, "write", { ...DATOS, estimado: { ...DATOS.estimado, restantes_hoy: 0 } });
    fireEvent.click(boton("Proponer con IA"));
    d = within(await screen.findByRole("dialog"));
    expect(d.getByRole("button", { name: "Generar las propuestas" })).toHaveProperty("disabled", true);
  });

  it("si los créditos se acabaron mientras respondía, el diálogo se pone al día", async () => {
    await abrir(BORRADOR, "write", DATOS);
    fireEvent.click(boton("Proponer con IA"));
    const d = within(await screen.findByRole("dialog"));
    fetchMock.mockResolvedValueOnce(json({ error: "Tu plan llegó al tope de créditos.", code: "plan_limit_creditos" }, 409));
    fetchMock.mockResolvedValueOnce(json({ ...DATOS, estimado: { creditos: 2, disponibles: 0, alcanza: false, restantes_hoy: 5 } }));
    fireEvent.click(d.getByRole("button", { name: "Generar las propuestas" }));
    expect(await d.findByRole("link", { name: "Mejorar mi plan" })).toBeTruthy();
    expect(d.queryByRole("button", { name: "Generar las propuestas" })).toBeNull();
  });

  it("consulta sola hasta que estén listas", async () => {
    await abrir(BORRADOR, "write", { ...DATOS, ultima: EN_COLA });
    fetchMock.mockImplementation(async (u: string) => (u.endsWith(G) ? json(LISTA) : json({ ...DATOS, ultima: LISTA })));
    expect(await screen.findByRole("button", { name: "Ver las propuestas" }, { timeout: 5000 })).toBeTruthy();
    expect(screen.getByText("Tus dos propuestas están listas.")).toBeTruthy();
  }, 10_000);

  it("si falla, dice que nada cambió y deja reintentar con lo ya escrito", async () => {
    await abrir(BORRADOR, "write", { ...DATOS, ultima: { ...LISTA, status: "fallida", error_code: "proveedor", propuestas: [] } });
    expect(screen.getByText("La IA no respondió. No se te cobró y tu tienda no cambió.")).toBeTruthy();
    fireEvent.click(boton("Intentar de nuevo"));
    await screen.findByRole("dialog");
    expect(screen.getByLabelText(/^¿Qué vendes/)).toHaveProperty("value", "Café");
    expect(screen.getByRole("radio", { name: /^Natural/ }).getAttribute("aria-checked")).toBe("true");
  });

  it("compara, avisa lo que se cambió y elige con la versión leída", async () => {
    const { container } = await abrir(BORRADOR, "write", { ...DATOS, ultima: LISTA });
    fireEvent.click(boton("Ver las propuestas"));
    const d = within(await screen.findByRole("dialog"));
    expect(d.getByText(/nadie ha comprobado: Texto de la portada\.$/)).toBeTruthy();
    expect(await violacionesGraves(container.ownerDocument.body)).toEqual([]);
    fetchMock.mockImplementation(async (u: string) => (u.endsWith("/elegir") ? json(ELEGIDA) : json(EN_USO)));
    fireEvent.click(d.getByRole("button", { name: "Usar Cálida" }));
    await screen.findByText("Estás usando la propuesta Cálida");
    expect(llamada("POST", `/generaciones/${G}/elegir`)!.cuerpo).toEqual({ version_id: version(7, CONFIG).id, lock_version: 1 });
  }, 15_000);

  it("con cambios sin guardar primero se guardan o se descartan", async () => {
    await abrir(BORRADOR, "write", { ...DATOS, ultima: LISTA });
    fireEvent.change(screen.getByLabelText(/^Nombre/), { target: { value: "Otro" } });
    fireEvent.click(boton("Ver las propuestas"));
    const d = within(await screen.findByRole("dialog"));
    expect(d.getByRole("button", { name: "Usar Cálida" })).toHaveProperty("disabled", true);
    fireEvent.click(d.getByRole("button", { name: "Descartar" }));
    expect(d.getByRole("button", { name: "Usar Cálida" })).toHaveProperty("disabled", false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("marca lo que escribió la IA hasta que el dueño lo cambia, y se puede volver", async () => {
    await abrir(ELEGIDA, "write", EN_USO);
    expect(screen.getByText(/^Propuesto por IA\./)).toBeTruthy();
    fireEvent.change(screen.getByLabelText(/^Eslogan/), { target: { value: "El mío" } });
    expect(screen.queryByText(/^Propuesto por IA\./)).toBeNull();
    expect(boton("Volver a lo que tenía")).toHaveProperty("disabled", true);
    fireEvent.change(screen.getByLabelText(/^Eslogan/), { target: { value: "Café para madrugar" } });
    parte("Secciones");
    expect(screen.getAllByText("Propuesto por IA")).toHaveLength(1);
    fetchMock.mockImplementation(async (u: string) => (u.endsWith("/volver") ? json({ ...BORRADOR, lock_version: 3 }) : json({ ...DATOS, ultima: LISTA })));
    fireEvent.click(boton("Volver a lo que tenía"));
    fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Volver" }));
    await waitFor(() => expect(screen.queryByText("Estás usando la propuesta Cálida")).toBeNull());
    expect(llamada("POST", `/generaciones/${G}/volver`)!.cuerpo).toEqual({ lock_version: 2 });
  });

  it("para publicar hay que verla y aceptarla", async () => {
    await abrir({ ...ELEGIDA, subdominio: "alba-cafe" }, "write", EN_USO);
    let vista = false;
    fetchMock.mockImplementation(async (u: string) =>
      u.endsWith("/publicar") ? json(PUBLICADA) : u.includes("generaciones") ? json(DATOS) : json({ ...ELEGIDA, subdominio: "alba-cafe", draft: { ...ELEGIDA.draft, falta_ver: !vista } }),
    );
    fireEvent.click(boton("Publicar"));
    const d = within(await screen.findByRole("dialog"));
    const publicar = d.getByRole("button", { name: "Publicar" });
    fireEvent.click(d.getByRole("checkbox", { name: "Revisé la tienda y puedo usar esta marca" }));
    expect(publicar).toHaveProperty("disabled", true);
    vista = true;
    await waitFor(() => expect(publicar).toHaveProperty("disabled", false), { timeout: 5000 });
    fireEvent.click(publicar);
    await waitFor(() => expect(llamada("POST", "/publicar")!.cuerpo).toEqual({ version_id: ELEGIDA.draft!.id, confirmo_revision: true, lock_version: 2 }));
  }, 10_000);
});

describe("Ajustar la tienda hablando (HU-TDA-17)", () => {
  const A = "bbbbbbbb-1111-4111-8111-111111111111";
  const G = "aaaaaaaa-1111-4111-8111-111111111111";
  const GENERACIONES: Generaciones = {
    estimado: { creditos: 2, disponibles: 300, alcanza: true, restantes_hoy: 5 }, ultima: null, en_uso: null, deshacer: null, textos: {}, que_vende: "", colores: [],
  };
  const cambio = (d: Partial<Diferencia> & { campo: string }): Diferencia => ({ seccion: null, antes: [], despues: [], orden_antes: [], orden_despues: [], dictado: false, ...d });
  const PENDIENTE: Ajuste = {
    id: A, situacion: "pendiente", error_code: null, created_at: "2026-12-31T15:00:00Z", creditos: 0.8, pedido: "portada más sobria y primero los postres", huella: "h1",
    diferencia: [
      cambio({ campo: "tema.colores.primario", antes: ["#1f3a8a"], despues: ["#26313f"] }),
      cambio({ campo: "titulo", seccion: { tipo: "portada", titulo: "Café de origen" }, antes: ["Café de origen"], despues: ["Envío gratis"], dictado: true }),
      cambio({ campo: "categoria_ids", seccion: { tipo: "categorias", titulo: null }, despues: ["Postres", null] }),
      cambio({ campo: "agregada", seccion: { tipo: "cuadricula", titulo: "Postres" } }),
      cambio({ campo: "columnas", seccion: { tipo: "cuadricula", titulo: "Postres" }, despues: ["2"] }),
      cambio({ campo: "orden", orden_antes: [{ tipo: "portada", titulo: null }], orden_despues: [{ tipo: "portada", titulo: null }, { tipo: "cuadricula", titulo: "Postres" }] }),
    ],
    no_se_puede: [{ codigo: "precios", mensaje: "Los precios se cambian en el catálogo." }], rechazados: ["portada.texto"],
  };
  const DATOS: Ajustes = { estimado: { creditos: 2, disponibles: 300, alcanza: true, restantes_hoy: 20 }, ultimo: null };
  const EN_MARCHA: Ajuste = { ...PENDIENTE, situacion: "en_marcha", creditos: null, diferencia: [], no_se_puede: [], rechazados: [], huella: null };
  const APLICADA: Tienda = { ...BORRADOR, lock_version: 2, draft: { ...version(9, CONFIG), origin: "ia", falta_ver: true, falta_aceptar: true } };
  const conAjuste: Generaciones = { ...GENERACIONES, deshacer: { id: A, kind: "ajustar" }, textos: { "portada.titulo": "Café de origen" } };
  const campo = () => screen.getByLabelText(/^¿Qué quieres cambiar/) as HTMLTextAreaElement;

  it("escribe o parte de un ejemplo, ve el costo y pide el cambio sin tocar la tienda", async () => {
    const { container } = await abrir(BORRADOR, "write", GENERACIONES, DATOS);
    expect(screen.getByText("Hoy puedes pedir 20 cambios más.")).toBeTruthy();
    expect(within(screen.getByRole("group", { name: "Ejemplos" })).getAllByRole("button")).toHaveLength(3);
    fireEvent.click(boton("Ver qué cambiaría"));
    expect((await screen.findAllByText("Cuéntanos qué quieres cambiar.")).length).toBeGreaterThan(0);
    expect(fetchMock).not.toHaveBeenCalled();
    fireEvent.click(boton("Portada más sobria y primero los postres"));
    expect(campo().value).toBe("Portada más sobria y primero los postres");
    expect(await violacionesGraves(container)).toEqual([]);
    await waitFor(() => expect(boton("Ver qué cambiaría")).toHaveProperty("disabled", false));
    fetchMock.mockResolvedValue(json(EN_MARCHA, 202));
    fireEvent.click(boton("Ver qué cambiaría"));
    await screen.findByText("Preparando tu cambio");
    expect(boton("Proponer con IA")).toHaveProperty("disabled", true);
    expect(llamada("POST", "/ajustes")!.cuerpo).toEqual({ pedido: "Portada más sobria y primero los postres", clave: expect.stringMatching(/^[0-9a-f-]{36}$/), confirmo_creditos: 2 });
  }, 15_000);

  it("muestra qué cambiaría, qué no se hizo y lo que hay que confirmar", async () => {
    const { container } = await abrir(BORRADOR, "write", GENERACIONES, { ...DATOS, ultimo: PENDIENTE });
    const lista = within(screen.getByRole("list", { name: "Qué cambiaría" }));
    for (const texto of ["Color: Botones", "#1f3a8a", "#26313f", "Portada «Café de origen»", "Envío gratis", "Todas", "Postres, Uno que ya no está"]) expect(lista.getByText(texto)).toBeTruthy();
    expect(lista.getAllByText("Lo escribiste tú; confirma que es cierto.")).toHaveLength(1);
    expect(lista.getByText("(sección nueva)")).toBeTruthy();
    expect(within(lista.getByRole("list")).getAllByRole("listitem").map((x) => x.textContent)).toEqual(["Portada", "Productos «Postres»"]);
    expect(screen.getByText("Los precios se cambian en el catálogo.")).toBeTruthy();
    expect(screen.getByText(/nadie ha comprobado: Texto de la portada\./)).toBeTruthy();
    expect(await violacionesGraves(container)).toEqual([]);
  }, 15_000);

  it("aplica lo que se vio, con la versión leída, y luego se puede deshacer", async () => {
    await abrir(BORRADOR, "write", GENERACIONES, { ...DATOS, ultimo: PENDIENTE });
    fetchMock.mockImplementation(async (u: string) =>
      json(u.endsWith("/aplicar") ? APLICADA : u.endsWith("/volver") ? { ...BORRADOR, lock_version: 3 } : u.endsWith("/ajustes") ? { ...DATOS, ultimo: { ...PENDIENTE, situacion: "aplicado", huella: null } } : conAjuste));
    fireEvent.click(boton("Aplicar"));
    const deshacer = await screen.findByRole("button", { name: "Deshacer el último cambio" });
    expect(llamada("POST", `/ajustes/${A}/aplicar`)!.cuerpo).toEqual({ huella: "h1", lock_version: 1 });
    await waitFor(() => expect(campo().value).toBe(""));
    await waitFor(() => expect(deshacer).toHaveProperty("disabled", false));
    fireEvent.click(deshacer);
    const d = within(await screen.findByRole("alertdialog"));
    expect(d.getByText(/También se deshace lo que editaste a mano después\./)).toBeTruthy();
    fireEvent.click(d.getByRole("button", { name: "Deshacer" }));
    await waitFor(() => expect(llamada("POST", `/generaciones/${A}/volver`)!.cuerpo).toEqual({ lock_version: 2 }));
  });

  it("si la diferencia ya no es la misma, muestra la nueva y no la aplica", async () => {
    await abrir(BORRADOR, "write", GENERACIONES, { ...DATOS, ultimo: PENDIENTE });
    const nueva = { ...PENDIENTE, huella: "h2", diferencia: [cambio({ campo: "tema.bordes", antes: ["suaves"], despues: ["rectos"] })] };
    fetchMock.mockImplementation(async (u: string) => (u.endsWith("/aplicar") ? json({ error: "Tu tienda cambió.", code: "ajuste_cambio" }, 409) : json(u.endsWith("/generaciones") ? GENERACIONES : { ...DATOS, ultimo: nueva })));
    fireEvent.click(boton("Aplicar"));
    expect(await screen.findByText("Rectos")).toBeTruthy();
    expect(screen.queryByText("#26313f")).toBeNull();
  });

  it("dos secciones sin título no se confunden: ni entre ellas ni con la que se quita", async () => {
    const seccion = (lugar: number | null) => ({ tipo: "cuadricula", titulo: null, lugar });
    await abrir(BORRADOR, "write", GENERACIONES, { ...DATOS, ultimo: { ...PENDIENTE, diferencia: [
      cambio({ campo: "columnas", seccion: seccion(2), antes: ["3"], despues: ["2"] }),
      cambio({ campo: "columnas", seccion: seccion(3), antes: ["3"], despues: ["4"] }),
      cambio({ campo: "quitada", seccion: seccion(4) }),
    ] } });
    const filas = within(screen.getByRole("list", { name: "Qué cambiaría" })).getAllByRole("listitem").map((x) => x.textContent!);
    expect(filas).toHaveLength(3);
    expect(filas[0]).toMatch(/sección 2 de la página.*Antes:3.*2$/);
    expect(filas[1]).toMatch(/sección 3 de la página.*4$/);
    expect(filas[2]).toMatch(/sección 4 de la página \(se quita\)$/);
  });

  it("si otra pestaña cambió la tienda, deja de ofrecer lo que ya no se puede deshacer", async () => {
    await abrir(BORRADOR, "write", conAjuste, DATOS);
    fetchMock.mockImplementation(async (u: string) => (u.endsWith("/volver")
      ? json({ error: "Otra persona cambió la tienda.", code: "tienda_cambio" }, 409) : json(u.endsWith("/generaciones") ? GENERACIONES : DATOS)));
    fireEvent.click(boton("Deshacer el último cambio"));
    fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Deshacer" }));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Deshacer el último cambio" })).toBeNull());
  });

  it("un corte no cobra dos veces y un pedido que no sirve lo dice junto al campo", async () => {
    await abrir(BORRADOR, "write", GENERACIONES, DATOS);
    fireEvent.change(campo(), { target: { value: "más sobria" } });
    fetchMock.mockResolvedValue(json({ error: "Sin respuesta." }, 502));
    fireEvent.click(boton("Ver qué cambiaría"));
    await waitFor(() => expect(boton("Ver qué cambiaría")).toHaveProperty("disabled", false));
    fetchMock.mockResolvedValue(json({ error: "Revisa los campos marcados.", code: "validation_error", fields: { pedido: "Tiene caracteres invisibles que no se admiten." } }, 422));
    fireEvent.click(boton("Ver qué cambiaría"));
    expect(await screen.findByText("Tiene caracteres invisibles que no se admiten.")).toBeTruthy();
    const claves = fetchMock.mock.calls.filter(([, o]) => o?.method === "POST").map(([, o]) => JSON.parse(o.body).clave);
    expect(claves).toHaveLength(2);
    expect(claves[0]).toBe(claves[1]);
  });

  it("descartar no toca la tienda y deja el pedido escrito para corregirlo", async () => {
    await abrir(BORRADOR, "write", GENERACIONES, { ...DATOS, ultimo: PENDIENTE });
    fetchMock.mockResolvedValue(json({ ...PENDIENTE, situacion: "descartado", huella: null }));
    fireEvent.click(boton("Descartar"));
    await waitFor(() => expect(campo().value).toBe(PENDIENTE.pedido));
    expect(fetchMock.mock.calls.map(([u]) => u)).toEqual([`/api/pack/commerce/tienda/ajustes/${A}/descartar`]);
  });

  it("fuera de alcance dice dónde se cambia; si falla, que nada cambió", async () => {
    await abrir(BORRADOR, "write", GENERACIONES, { ...DATOS, ultimo: { ...PENDIENTE, situacion: "sin_cambios", diferencia: [], rechazados: [], huella: null } });
    expect(screen.getByText("Tu tienda sigue igual.")).toBeTruthy();
    expect(screen.getByText("Los precios se cambian en el catálogo.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Aplicar" })).toBeNull();
    cleanup();
    await abrir(BORRADOR, "write", GENERACIONES, { ...DATOS, ultimo: { ...EN_MARCHA, situacion: "fallido", error_code: "proveedor" } });
    expect(screen.getByText("La IA no respondió. No se te cobró y tu tienda no cambió.")).toBeTruthy();
    expect(campo().value).toBe(PENDIENTE.pedido);
  });

  it("con cambios sin guardar no pide ni aplica", async () => {
    await abrir(BORRADOR, "write", conAjuste, { ...DATOS, ultimo: PENDIENTE });
    fireEvent.change(screen.getByLabelText(/^Nombre/), { target: { value: "Otro" } });
    expect(boton("Aplicar")).toHaveProperty("disabled", true);
    expect(boton("Deshacer el último cambio")).toHaveProperty("disabled", true);
    fireEvent.click(screen.getAllByRole("button", { name: "Descartar" })[0]);
    expect(boton("Aplicar")).toHaveProperty("disabled", false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sin cupo o mientras la IA prepara propuestas no se puede pedir", async () => {
    await abrir(BORRADOR, "write", GENERACIONES, { ...DATOS, estimado: { ...DATOS.estimado, restantes_hoy: 0 } });
    expect(boton("Ver qué cambiaría")).toHaveProperty("disabled", true);
    cleanup();
    const enCola = { id: G, status: "en_cola", error_code: null, created_at: "2026-12-31T15:00:00Z", finished_at: null, creditos: null, elegida: null, propuestas: [], respuestas: { que_vende: "Café", estilo: "natural" } } as unknown as Generacion;
    await abrir(BORRADOR, "write", { ...GENERACIONES, ultima: enCola }, DATOS);
    expect(boton("Ver qué cambiaría")).toHaveProperty("disabled", true);
    expect(screen.getByText("La IA está preparando tus propuestas. Podrás pedir cambios cuando termine.")).toBeTruthy();
  });

  it("en solo lectura, sin plan o si la API no lo trae, no aparece", async () => {
    await abrir(BORRADOR, "read", GENERACIONES, DATOS);
    expect(screen.queryByText("Pide un cambio con tus palabras")).toBeNull();
    cleanup();
    await abrir({ ...BORRADOR, included_in_plan: false }, "write", GENERACIONES, DATOS);
    expect(screen.queryByText("Pide un cambio con tus palabras")).toBeNull();
    cleanup();
    await abrir(BORRADOR, "write", GENERACIONES);
    expect(screen.queryByText("Pide un cambio con tus palabras")).toBeNull();
  });
});
