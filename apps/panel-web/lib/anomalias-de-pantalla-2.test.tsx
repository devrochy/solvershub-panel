// @vitest-environment jsdom
import type { ReactNode } from "react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { DialogoPorcentaje } from "@/app/(app)/connections/[id]/(ficha)/versions/_components/prueba-con-una-parte";
import { PerfilForm } from "@/app/(app)/profile/_components/perfil-form";
import { TarjetaElegible } from "@/components/ui/elegibles";
import { FeedbackProviders } from "@/components/ui/providers";
import { motivoDeTarea, nombreDeEtapa, nombreDeProcedimiento } from "@/lib/agentes";
import { mensajeDeValidacion } from "@/lib/api/validacion";
import type { Me } from "@/lib/api/types";
import { estadoDeConexion } from "@/lib/conexion-ficha";
import { areasDelCatalogo } from "@/lib/feedback";
import { etiqueta } from "@/lib/inmobiliario";
import { escribeEn } from "@/lib/permisos-servidor";
import { eventoLabel, moduloDeEvento } from "@/lib/plantillas";
import { CODIGO_BANDERA_APAGADA } from "@/lib/plantillas-opciones";
import { conFechaLocal } from "@/lib/shell/paleta";
import { RESPUESTAS, me } from "@/lib/testing/fixtures";
import { resolverServidor } from "@/lib/testing/servidor";
import { estadoEntreAgentes } from "@/lib/turno";

// Anomalías del ciclo del 2027-01-01, parte 2: una prueba por corrección con lógica.

type Respuesta = { ok: boolean; status: number; data?: unknown; error?: string; code?: string };
let respuestas: Record<string, Respuesta> = {};
const pedidas: string[] = [];

vi.mock("@/lib/api/server", async (original) => ({
  ...(await original<typeof import("@/lib/api/server")>()),
  getBusinessCurrency: async () => "COP",
  getBusinessTimezone: async () => "America/Bogota",
  apiFetch: vi.fn(async (ruta: string) => {
    const clave = ruta.split("?")[0];
    pedidas.push(clave);
    if (respuestas[clave]) return respuestas[clave];
    const data = RESPUESTAS[clave];
    return data === undefined ? { ok: false, status: 404, error: `Sin fixture para ${ruta}` } : { ok: true, status: 200, data };
  }),
}));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => undefined, getAll: () => [], has: () => false }),
  headers: async () => new Headers(),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), replace: vi.fn(), push: vi.fn(), prefetch: vi.fn(), back: vi.fn() }),
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
  redirect: vi.fn(),
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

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
  respuestas = {};
  pedidas.length = 0;
});
afterEach(cleanup);

const bien = (data: unknown): Respuesta => ({ ok: true, status: 200, data });
const conPermiso = (seccion: string, nivel: "read" | "write") =>
  bien({ ...me, role: "colaborador", permissions: { [seccion]: nivel } });

async function pintar(pagina: unknown, props: Record<string, unknown> = {}) {
  const Pagina = pagina as (p: unknown) => Promise<ReactNode>;
  const arbol = await resolverServidor(
    await Pagina({ searchParams: Promise.resolve({}), params: Promise.resolve({}), ...props }),
  );
  return render(<FeedbackProviders>{arbol}</FeedbackProviders>);
}

describe("con «Ver» no se ofrece lo que la API rechaza (A-69)", () => {
  it("la regla es la del servidor", () => {
    expect(escribeEn({ role: "master", permissions: {} } as never, "pack_commerce")).toBe(true);
    expect(escribeEn({ role: "colaborador", permissions: { pack_commerce: "read" } } as never, "pack_commerce")).toBe(false);
    expect(escribeEn({ role: "colaborador", permissions: { pack_commerce: "write" } } as never, "pack_commerce")).toBe(true);
  });

  it("Contratos: «Nuevo contrato» solo con «Editar»", async () => {
    const pagina = (await import("@/app/(app)/real-estate/contracts/page")).default;
    respuestas["/pack/pack_inmobiliario/contratos"] = bien({ items: [], total: 0, page: 1, page_size: 20 });
    respuestas["/admin/me"] = conPermiso("pack_inmobiliario:contratos", "read");
    await pintar(pagina);
    expect(screen.queryByRole("link", { name: "Nuevo contrato" })).toBeNull();
    cleanup();
    respuestas["/admin/me"] = conPermiso("pack_inmobiliario:contratos", "write");
    await pintar(pagina);
    expect(screen.getByRole("link", { name: "Nuevo contrato" })).toBeTruthy();
  });

  it("la página de alta de un inmueble no abre con «Ver»", async () => {
    respuestas["/admin/me"] = conPermiso("pack_inmobiliario:inventario", "read");
    await pintar((await import("@/app/(app)/real-estate/inventory/new/page")).default);
    expect(screen.getByText("No tienes acceso a esta sección")).toBeTruthy();
    expect(pedidas.some((r) => r.endsWith("/opciones"))).toBe(false);
  });

  it("Promociones y Categorías de Ventas: sin botones de crear", async () => {
    respuestas["/admin/me"] = conPermiso("pack_commerce", "read");
    for (const r of ["promotions", "categories", "products"]) respuestas[`/pack/commerce/${r}`] = bien([]);
    respuestas["/pack/commerce/modulos"] = bien({ aliados: false });
    await pintar((await import("@/app/(app)/commerce/promotions/page")).default);
    expect(screen.queryByRole("link", { name: /Nueva promoción/ })).toBeNull();
    cleanup();
    await pintar((await import("@/app/(app)/commerce/categories/page")).default);
    expect(screen.queryByRole("link", { name: /Nueva categoría/ })).toBeNull();
  });
});

describe("la causa se dice, no «Revisa tu conexión»", () => {
  it("conectar un canal sin permiso muestra que falta el acceso (A-10)", async () => {
    for (const canal of ["whatsapp", "instagram", "messenger"]) {
      const pagina = (await import(`@/app/(app)/connections/${canal}/page.tsx`)).default;
      pedidas.length = 0;
      await pintar(pagina).catch(() => undefined);
      const rutas = [...new Set(pedidas)];
      cleanup();
      for (const r of rutas) if (r !== "/admin/me") respuestas[r] = { ok: false, status: 403, error: "Sin permiso" };
      await pintar(pagina);
      expect(screen.getByText("No tienes acceso a esta sección"), canal).toBeTruthy();
      cleanup();
      respuestas = {};
    }
  });

  it("referidos sin negocio vendedor muestra el motivo de la API (A-13)", async () => {
    const error = "No hay un negocio vendedor configurado para el programa de referidos.";
    const pagina = (await import("@/app/(app)/platform/referrals/page")).default;
    respuestas["/admin/me"] = bien({ ...me, role: "master" });
    await pintar(pagina).catch(() => undefined);
    cleanup();
    for (const r of new Set(pedidas)) if (r !== "/admin/me") respuestas[r] = { ok: false, status: 404, error };
    const { container } = await pintar(pagina);
    expect(container.textContent).toContain(error);
    expect(container.textContent).not.toMatch(/Revisa tu conexión/);
  });
});

describe("textos legibles", () => {
  it("procedimientos, etapas y estados entre agentes (A-11)", () => {
    expect(nombreDeProcedimiento("crear_cotizacion")).toBe("Crear cotización");
    expect(nombreDeEtapa("esperando_direccion")).toMatch(/^[A-ZÁÉÍÓÚ][^_]*$/);
    expect(estadoEntreAgentes("loop_detected")).toBe("Se detuvo: daban vueltas en lo mismo");
    expect(estadoEntreAgentes("accepted")).toBe("Aceptado");
  });

  it("las áreas de feedback no se repiten y la del menú sigue (A-12)", () => {
    const areas = areasDelCatalogo({
      areas: ["pack_subscriptions", "pack_subscriptions:suscripciones", "pack_inmobiliario", "costs"].map((clave) => ({ clave, etiqueta: clave })),
    } as never);
    const etiquetas = areas.map((a) => a.etiqueta);
    expect(new Set(etiquetas).size).toBe(etiquetas.length);
    expect(areas.map((a) => a.clave)).toContain("pack_subscriptions:suscripciones");
    expect(etiquetas).toContain("Costos de IA");
    expect(etiquetas.join(" ")).not.toMatch(/pack_|LLM/);
  });

  it("motivos de tarea, campos de un 422 y opciones de inmobiliaria (A-72, A-73)", () => {
    expect(motivoDeTarea("pidio_humano")).toBe("El cliente pidió una persona");
    expect(motivoDeTarea("Ya no lo necesita")).toBe("Ya no lo necesita");
    const mensaje = mensajeDeValidacion([{ type: "missing", loc: ["body", "tax_id_type"], msg: "Field required" }] as never);
    expect(mensaje).toMatch(/Tipo de documento/);
    expect(mensaje).not.toMatch(/tax_id_type/);
    expect(etiqueta("balcon")).toBe("Balcón");
    expect(eventoLabel("inmobiliario.visita_agendada")).toBe("Visita al inmueble agendada");
    expect(eventoLabel("modulo.algo_nuevo")).toBe("Algo nuevo");
    expect(moduloDeEvento("inmobiliario.visita_agendada")).toBe("Inmobiliaria");
  });

  it("la fecha de una cita en la búsqueda va en la hora del negocio (A-70)", () => {
    const local = (iso: string) => `local(${iso})`;
    expect(conFechaLocal("Cita · 2027-01-05T15:00:00+00:00", local)).toBe("Cita · local(2027-01-05T15:00:00+00:00)");
    expect(conFechaLocal("Cliente · 300 123", local)).toBe("Cliente · 300 123");
  });

  it("el estado de la conexión no afirma lo que no consta (A-64)", () => {
    const base = { active: true, health: "ok", meta_connection_id: null } as never as Parameters<typeof estadoDeConexion>[0];
    expect(estadoDeConexion({ ...base, type_id: "whatsapp_waweb", display_phone_number: null, display_name: null }).label).toBe("Sin vincular");
    expect(estadoDeConexion({ ...base, type_id: "whatsapp_waweb", display_phone_number: "+57 300", display_name: null }).label).not.toBe("Sin vincular");
    expect(estadoDeConexion({ ...base, type_id: "email_smtp" }).label).toBe("Activa");
  });
});

describe("controles", () => {
  it("«Lista» y «Cuadrícula» llevan siempre la vista en el enlace (A-53)", async () => {
    await pintar((await import("@/app/(app)/agents/page")).default);
    const enlaces = screen.getAllByRole("link").map((a) => a.getAttribute("href")).filter((h) => h?.startsWith("/agents?vista="));
    expect(enlaces.length).toBeGreaterThanOrEqual(2);
  });

  it("«Probar plantilla con opciones» no se ofrece con la función apagada (A-18)", async () => {
    const pagina = (await import("@/app/(app)/assistant/page")).default as unknown as (p: unknown) => Promise<{ props: { children: { props: { probarOpciones?: unknown } }[] } }>;
    const ofrecida = async () => (await pagina({ searchParams: Promise.resolve({}) })).props.children[1].props.probarOpciones;
    respuestas["/admin/me"] = bien({ ...me, role: "master" });
    respuestas["/plantillas-opciones"] = { ok: false, status: 404, code: CODIGO_BANDERA_APAGADA, error: "apagada" };
    expect(await ofrecida()).toBeUndefined();
    respuestas["/plantillas-opciones"] = bien([]);
    expect(await ofrecida()).toBeTruthy();
  });

  it("el tester también termina la bienvenida (A-56)", async () => {
    const { redirect } = await import("next/navigation");
    const pagina = (await import("@/app/(onboarding)/welcome/page")).default as unknown as (p: unknown) => Promise<unknown>;
    const entrar = async (role: string) => {
      vi.mocked(redirect).mockReset();
      respuestas["/admin/me"] = bien({ ...me, role, tenant: { ...me.tenant!, role: "colaborador" } });
      respuestas["/admin/onboarding"] = bien({ pasos: [], recorrido: { aplica: true, estado: "en_curso", paso: 1, agente_id: null } });
      respuestas["/admin/settings"] = bien({});
      await pagina({ searchParams: Promise.resolve({ paso: "1" }) }).catch(() => undefined);
      return vi.mocked(redirect).mock.calls.length;
    };
    expect(await entrar("tester")).toBe(0);
    expect(await entrar("user")).toBeGreaterThan(0);
  });

  it("un porcentaje fuera de 1 a 50 avisa y no se envía (A-55)", () => {
    const onConfirmar = vi.fn();
    render(<DialogoPorcentaje abierto onCerrar={vi.fn()} titulo="Probar" confirmar="Empezar" pending={false} onConfirmar={onConfirmar} />);
    const campo = screen.getByLabelText(/Porcentaje/);
    fireEvent.change(campo, { target: { value: "80" } });
    fireEvent.blur(campo);
    fireEvent.click(screen.getByRole("button", { name: "Empezar" }));
    expect(onConfirmar).not.toHaveBeenCalled();
    expect(screen.getByText("El porcentaje debe estar entre 1 y 50.")).toBeTruthy();
    fireEvent.change(campo, { target: { value: "20" } });
    fireEvent.blur(campo);
    fireEvent.click(screen.getByRole("button", { name: "Empezar" }));
    expect(onConfirmar).toHaveBeenCalledWith(20);
  });

  it("tocar la opción ya elegida avisa para cerrar el selector (A-59)", () => {
    const onReelegir = vi.fn();
    render(<TarjetaElegible nombre="tipo" valor="a" elegida onElegir={vi.fn()} onReelegir={onReelegir} titulo="Ventas" icono={<svg />} />);
    fireEvent.click(screen.getByRole("radio"));
    expect(onReelegir).toHaveBeenCalledOnce();
  });

  it("el perfil muestra el rol en el negocio, no el global (A-66)", () => {
    const yo = { ...me, role: "user", tenant: { ...me.tenant!, role: "owner" } } as unknown as Me;
    const { container } = render(<PerfilForm me={yo} />);
    expect(container.textContent).toMatch(/Propietario|Dueño/);
  });

  it("la 404 dentro del panel no anida otro <main> (A-17)", async () => {
    const NoEncontrada = (await import("@/app/(app)/not-found")).default;
    const { container } = render(<NoEncontrada />);
    expect(container.querySelector("main")).toBeNull();
    expect(screen.getByRole("link").getAttribute("href")).toBe("/dashboard");
  });
});
