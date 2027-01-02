import { describe, expect, it } from "vitest";

import { NAV_GROUPS } from "@/components/shell/nav";

import { gruposVisibles, hojaDe, itemActivo, migasPara, pestanasPara, rutasDelMenu } from "./navegacion";
import { cookieModoSidebar, leerModoSidebar } from "./preferencias";
import { puedeVerRuta } from "./sesion";
import { conTextos } from "@/lib/testing/textos";

const TODO = conTextos(() => Object.fromEntries(rutasDelMenu().map((r) => [hojaDe(r).section, "write"])));
const grupos = conTextos(() => gruposVisibles(TODO));
const etiquetas = (gs: ReturnType<typeof gruposVisibles>) => gs.flatMap((g) => g.visible.map((i) => i.label));

/**
 * Rutas del menú anterior (origin/main antes de HU-UX-02) con su clave de RBAC. El menú v2
 * solo las reagrupa: si una ruta dejara de estar en el menú, `puedeVerRuta` dejaría de
 * protegerla. Horario cambia a la clave que define el backend (`pack_calendar:configuracion`).
 */
const RUTAS_ANTERIORES: [string, string, boolean][] = [
  ["/dashboard", "dashboard", false], ["/agents", "agents", false], ["/conversations", "conversations", false],
  ["/escalations", "escalations", false], ["/leads", "leads", false], ["/connections", "connections", false],
  ["/skills", "plugins", false], ["/collaborators", "collaborators", false], ["/settings", "settings", false],
  ["/costs", "costs", true], ["/plan", "plan", false], ["/collections", "pack_cobranza:resumen", false],
  ["/collections/collectors", "pack_cobranza:gestores", false], ["/collections/portfolios", "pack_cobranza:carteras", false],
  ["/collections/customers", "pack_cobranza:clientes", false],
  ["/collections/payments", "pack_cobranza:cobros", false], ["/collections/promises", "pack_cobranza:promesas", false],
  ["/collections/reports", "pack_cobranza:reportes", false],
  ["/collections/monitoring", "pack_cobranza:monitoreo", false], ["/collections/rules", "pack_cobranza:reglas", false],
  ["/collections/audit", "pack_cobranza:auditoria", false], ["/commerce", "pack_commerce", false],
  // HU-COB-11: gestores en campo; mismo permiso que la Ruta del día.
  ["/collections/in-field", "pack_cobranza:carteras", false],
  ["/commerce/products", "pack_commerce", false], ["/commerce/categories", "pack_commerce", false],
  ["/commerce/promotions", "pack_commerce", false], ["/commerce/orders", "pack_commerce", false],
  // HU-CAL-08: Agenda es una sola vista; las rutas viejas (`/calendario/citas|tipos|horario|bloqueos`)
  // redirigen a ella y ya no son ítems del menú.
  ["/calendar", "pack_calendar:citas", false], ["/assistant", "connections", false], ["/messages", "connections", false],
  ["/dlq", "settings", false], ["/tenants", "tenants", false], ["/platform/meta", "tenants", false],
  ["/platform/meta/embedded-signup", "tenants", false], ["/tenants/auto-signup", "tenants", true],
  ["/testing", "qa", false],
  // ADR-0183: gestión de crons de la plataforma, solo master.
  ["/platform/crons", "tenants", true],
  ["/platform/feedback", "tenants", true],
  // SPEC-55 (HU-REF-12): programa de referidos de la plataforma, solo master.
  ["/platform/referrals", "tenants", true],
  // SPEC-64 (HU-AYU-07): preguntas y gasto del chat de ayuda, solo master.
  ["/platform/help", "tenants", true],
  // Nuevas después del menú v2.
  ["/commerce/partners", "pack_commerce", false],
  // HU-TDA-11: la tienda virtual.
  ["/commerce/store", "pack_commerce", false],
  // SPEC-35 (D-43): entrada propia «Suscripciones».
  ["/subscriptions", "pack_subscriptions:suscripciones", false], ["/subscriptions/list", "pack_subscriptions:suscripciones", false],
  ["/subscriptions/customers", "pack_subscriptions:suscripciones", false], ["/subscriptions/payments", "pack_subscriptions:suscripciones", false],
  ["/subscriptions/plans", "pack_subscriptions:suscripciones", false],
  // HU-AOS-26: permisos entre agentes y «Probar una frase».
  ["/agents/collaboration", "settings", false],
  // HU-AOS-29: tablero de fiabilidad.
  ["/agents/quality", "agents", false],
  // HU-CRM-12: lista de clientes de Ventas y de Agenda; exigen la sección `leads`, como Clientes.
  // `/leads/captados` ya no es una pestaña: redirige a `/leads` con el filtro «Con datos».
  ["/commerce/customers", "leads", false], ["/calendar/customers", "leads", false],
  // HU-ACC-04 (ADR-0174): Dispositivos y Alertas de acceso salen de Cobranza y son del negocio. Rediseño B (SEG):
  // una sola página `/seguridad` con los equipos; el historial de alertas queda en su ruta, con su propia clave.
  ["/security", "devices", false], ["/security/alerts", "access_alerts", false],
  // ADR-0200: automatizaciones del negocio (crons de los packs habilitados).
  ["/settings/automations", "automatizaciones", false],
  // SPEC-55 (HU-REF-11): código y referidos del owner.
  ["/referrals", "referidos", false],
  // SPEC-58 (HU-FAC-05): facturación por negocio; la configuración se llega desde la bandeja (pestaña oculta).
  ["/invoicing", "pack_invoicing", false], ["/invoicing/settings", "pack_invoicing:config", false],
  // SPEC-28 (HU-INMO-11): inventario y captaciones de la inmobiliaria, secciones del pack.
  ["/real-estate/inventory", "pack_inmobiliario:inventario", false], ["/real-estate/listings-intake", "pack_inmobiliario:captaciones", false],
  ["/real-estate/contracts", "pack_inmobiliario:contratos", false], ["/real-estate/kpis", "pack_inmobiliario:kpis", false],
  ["/real-estate/market", "pack_inmobiliario:mercado", false],
];

describe("menú v2 (HU-UX-02)", () => {
  it("cada ruta del menú anterior sigue en el menú con la misma clave de permiso", () => {
    const actuales = rutasDelMenu().map((r) => {
      const hoja = hojaDe(r);
      return [hoja.href, hoja.section, Boolean(hoja.soloMaster)];
    });
    expect(actuales).toHaveLength(RUTAS_ANTERIORES.length);
    expect(new Set(actuales.map(([href]) => href)).size).toBe(actuales.length);
    for (const ruta of RUTAS_ANTERIORES) expect(actuales).toContainEqual(ruta);
  });

  it("las rutas que salieron del menú siguen protegidas por connections", () => {
    for (const ruta of ["/templates", "/templates/events", "/option-templates", "/option-templates/confirmar_cita", "/connections/requirements", "/connections/production"]) {
      expect(
        puedeVerRuta(ruta, { permisos: { connections: "read" }, esMaster: false, negocioId: "t" }),
        ruta,
      ).toBe(true);
      expect(
        puedeVerRuta(ruta, { permisos: { connections: null }, esMaster: false, negocioId: "t" }),
        ruta,
      ).toBe(false);
    }
  });

  it("el tester abre los reportes de clientes por enlace, sin verlos en el menú (A-41)", () => {
    const tester = { tenants: "read", qa: "write" } as const;
    const sesion = { permisos: tester, esMaster: false, negocioId: "t" };
    expect(puedeVerRuta("/platform/feedback", sesion)).toBe(true);
    expect(puedeVerRuta("/platform/crons", sesion)).toBe(false);
    expect(puedeVerRuta("/platform/feedback", { ...sesion, permisos: { tenants: "read" } })).toBe(false);
  });

  it("un dueño con todos los packs ve 16 entradas en 4 grupos (Suscripciones tiene la suya, D-43)", () => {
    const owner = { ...TODO, tenants: null, qa: null };
    const visibles = gruposVisibles(owner);
    expect(visibles.map((g) => g.group.label)).toEqual(["Operación", "Tu asistente", "Negocio", "Cuenta"]);
    expect(etiquetas(visibles)).toEqual([
      "Resumen", "Conversaciones", "Clientes", "Agentes", "Conexiones", "Agenda", "Ventas", "Suscripciones", "Facturación", "Inmobiliaria", "Cobranza",
      "Consumo y plan", "Equipo", "Referidos", "Seguridad", "Configuración",
    ]);
  });

  it("Facturación no se ve sin concesión explícita (opt-in, ADR-0169)", () => {
    expect(etiquetas(gruposVisibles({ plan: "read", collaborators: "write" }))).not.toContain("Facturación");
    expect(etiquetas(gruposVisibles({ plan: "read", pack_invoicing: "read" }))).toContain("Facturación");
  });

  it("Referidos solo se ve con la sección `referidos` (HU-REF-11: el gestor no la tiene)", () => {
    expect(etiquetas(gruposVisibles({ ...TODO, referidos: null }))).not.toContain("Referidos");
    expect(etiquetas(gruposVisibles({ plan: "read", collaborators: "write" }))).not.toContain("Referidos");
    expect(etiquetas(gruposVisibles({ referidos: "read" }))).toEqual(["Referidos"]);
  });

  it("una entrada se ve con una sola pestaña permitida y lleva a esa pestaña", () => {
    const soloAlertas = gruposVisibles({ access_alerts: "read" });
    expect(etiquetas(soloAlertas)).toEqual(["Seguridad"]);
    expect(soloAlertas[0].visible[0].href).toBe("/security/alerts");
    expect(soloAlertas[0].visible[0].tabs?.map((t) => t.label)).toEqual(["Historial de accesos"]);
  });

  it("los costos técnicos son de Plataforma y solo los ve el master (rediseño B de Consumo y plan)", () => {
    expect(gruposVisibles({ costs: "read", plan: "read" }).flatMap((g) => g.visible.map((i) => i.label))).toEqual(["Consumo y plan"]);
    const master = gruposVisibles({ costs: "read" }, NAV_GROUPS, true);
    expect(master.map((g) => g.group.label)).toEqual(["Plataforma"]);
    expect(master[0].visible.map((i) => [i.label, i.href])).toEqual([["Costos técnicos", "/costs"]]);
  });

  it("Probar asistente ya no es pestaña de Agentes (HU-UX-09) pero /asistente sigue protegida por connections", () => {
    const agentes = pestanasPara("/agents", grupos);
    expect(agentes.pestanas.map((p) => p.label)).not.toContain("Probar asistente");
    expect(agentes.ocultas).toContain("/assistant");
    expect(puedeVerRuta("/assistant", { permisos: { connections: "read" }, esMaster: false, negocioId: "t" })).toBe(true);
    expect(puedeVerRuta("/assistant", { permisos: { connections: null }, esMaster: false, negocioId: "t" })).toBe(false);
  });

  it("cada entrada del menú tiene su propio ícono (la barra plegada se lee por íconos)", () => {
    const entradas = NAV_GROUPS.flatMap((g) => g.items);
    expect(new Set(entradas.map((i) => i.icon)).size).toBe(entradas.length);
  });
});

describe("navegación del shell (HU-DS-04)", () => {
  it("solo muestra los grupos con secciones permitidas", () => {
    const soloAtencion = gruposVisibles({ conversations: "write", escalations: "read" });
    expect(soloAtencion.map((g) => g.group.id)).toEqual(["operacion"]);
    expect(etiquetas(soloAtencion)).toEqual(["Conversaciones"]);
    expect(soloAtencion[0].visible[0].tabs?.map((t) => t.label)).toEqual(["Conversaciones", "Escalaciones"]);
    expect(soloAtencion[0].visible[0].tabs?.[0].pestana).toBe("Chats");
  });

  it("un tester (ADR-0134) ve Pruebas y Equipo; sin la sección, Equipo se oculta", () => {
    const visibles = etiquetas(gruposVisibles(TODO));
    expect(visibles).toContain("Pruebas");
    expect(visibles).toContain("Equipo");
    expect(etiquetas(gruposVisibles({ ...TODO, collaborators: null }))).not.toContain("Equipo");
    expect(itemActivo("/testing/reports/1", grupos)?.item.label).toBe("Pruebas");
    // Un owner de negocio no tiene la sección `qa`: no ve Pruebas.
    expect(etiquetas(gruposVisibles({ ...TODO, qa: null }))).not.toContain("Pruebas");
  });

  it("Alta automática es solo del master, aunque tenga la sección `tenants`", () => {
    const pestanas = (esMaster: boolean) =>
      gruposVisibles({ tenants: "write" }, NAV_GROUPS, esMaster)[0].visible.flatMap((i) => i.tabs?.map((t) => t.label) ?? []);
    expect(pestanas(false)).toEqual(["Negocios", "App de Meta", "Embedded Signup"]);
    expect(pestanas(true)).toContain("Alta automática");
    expect(itemActivo("/tenants/auto-signup", gruposVisibles(TODO, NAV_GROUPS, true))?.tab?.label).toBe("Alta automática");
  });

  it("la página activa es la más específica, y el ítem es su entrada", () => {
    expect(itemActivo("/collections/portfolios/7", grupos)).toMatchObject({ item: { label: "Cobranza" }, tab: { label: "Carteras" } });
    expect(itemActivo("/collections", grupos)?.tab?.label).toBe("Resumen");
    expect(itemActivo("/connections/requirements", grupos)).toMatchObject({ item: { label: "Conexiones" }, tab: null });
    expect(itemActivo("/dashboard", grupos)).toMatchObject({ item: { label: "Resumen" }, tab: null });
    expect(itemActivo("/no-existe", grupos)).toBeNull();
  });

  it("la pestaña que se llama como su entrada no se repite en las migas", () => {
    expect(migasPara("/conversations", grupos)).toEqual([{ label: "Operación" }, { label: "Conversaciones" }]);
    expect(migasPara("/agents", grupos)).toEqual([{ label: "Tu asistente" }, { label: "Agentes" }]);
    expect(migasPara("/agents/ventas", grupos, "Ventas").at(-2)).toEqual({ label: "Agentes", href: "/agents" });
  });

  it("una pestaña puede tener un texto más corto que el nombre de su página", () => {
    expect(pestanasPara("/conversations", grupos).pestanas.map((p) => p.label)).toEqual(["Chats", "Escalaciones"]);
  });

  it("migas: grupo › entrada › pestaña, y el título en un detalle", () => {
    expect(migasPara("/collections/portfolios", grupos)).toEqual([
      { label: "Negocio" },
      { label: "Cobranza", href: "/collections" },
      { label: "Carteras" },
    ]);
    expect(migasPara("/collections/portfolios/7", grupos, "Cartera Norte")).toEqual([
      { label: "Negocio" },
      { label: "Cobranza", href: "/collections" },
      { label: "Carteras", href: "/collections/portfolios" },
      { label: "Cartera Norte" },
    ]);
    // Un cliente cuelga de su cartera: los padres de datos van entre la pestaña y el título.
    expect(
      migasPara("/collections/portfolios/7/customers/42", grupos, "Ana Pérez", [
        { label: "Cartera Norte", href: "/collections/portfolios/7" },
        { label: "Clientes", href: "/collections/portfolios/7/customers" },
      ]),
    ).toEqual([
      { label: "Negocio" },
      { label: "Cobranza", href: "/collections" },
      { label: "Carteras", href: "/collections/portfolios" },
      { label: "Cartera Norte", href: "/collections/portfolios/7" },
      { label: "Clientes", href: "/collections/portfolios/7/customers" },
      { label: "Ana Pérez" },
    ]);
    // En la portada de la entrada, la entrada no se enlaza a sí misma.
    expect(migasPara("/calendar", grupos)).toEqual([{ label: "Negocio" }, { label: "Agenda" }, { label: "Citas" }]);
    expect(migasPara("/calendar/customers", grupos)).toEqual([
      { label: "Negocio" },
      { label: "Agenda", href: "/calendar" },
      { label: "Clientes" },
    ]);
    expect(migasPara("/dashboard", grupos)).toEqual([{ label: "Operación" }, { label: "Resumen" }]);
  });

  it("pestañas: las de la entrada y, con subgrupos, las del subgrupo actual", () => {
    expect(pestanasPara("/calendar", grupos).pestanas.map((p) => p.label)).toEqual(["Citas", "Clientes"]);
    const cobranza = pestanasPara("/collections/rules", grupos);
    expect(cobranza.subgrupos).toEqual([
      { href: "/collections", label: "Resumen" },
      { href: "/collections/portfolios", label: "Carteras" },
      { href: "/collections/payments", label: "Actividad" },
      { href: "/collections/collectors", label: "Equipo" },
      { href: "/collections/monitoring", label: "Asistente" },
    ]);
    expect(cobranza.subgrupoActual).toBe("/collections/monitoring");
    expect(cobranza.pestanas.map((p) => p.label)).toEqual(["Actividad del agente", "Reglas de negociación"]);
    // Carteras y Resumen son áreas de una sola sección: sin segunda fila. Clientes es una página oculta.
    expect(pestanasPara("/collections/portfolios/7", grupos).pestanas).toEqual([]);
    expect(pestanasPara("/collections/customers", grupos)).toMatchObject({ pestanas: [], subgrupoActual: "/collections/portfolios" });
    expect(pestanasPara("/dashboard", grupos)).toEqual({ subgrupos: [], subgrupoActual: null, pestanas: [], ocultas: [] });
  });

  it("Seguridad es del negocio: sale de Cobranza y se ve con sus propias secciones (HU-ACC-04)", () => {
    const cobranza = pestanasPara("/collections/collectors", grupos);
    expect(cobranza.subgrupos.map((s) => s.label)).toEqual(["Resumen", "Carteras", "Actividad", "Equipo", "Asistente"]);
    expect(cobranza.pestanas.map((p) => p.label)).toEqual(["Gestores", "En campo", "Auditoría"]);
    const sesion = (permisos: Record<string, string>) => ({ permisos, esMaster: false, negocioId: "t" });
    const soloAlertas = gruposVisibles({ access_alerts: "read" });
    expect(puedeVerRuta("/security/alerts", sesion({ access_alerts: "read" }))).toBe(true);
    expect(puedeVerRuta("/security", sesion({ access_alerts: "read" }))).toBe(false);
    expect(etiquetas(soloAlertas)).toContain("Seguridad");
    // Con una sola pestaña permitida, la entrada lleva directo a ella.
    expect(pestanasPara("/security/alerts", soloAlertas).pestanas).toEqual([]);
    // Rediseño B: una sola página, sin pestañas; el historial no es pestaña.
    expect(pestanasPara("/security", grupos).pestanas).toEqual([]);
    expect(pestanasPara("/security/alerts", grupos).pestanas).toEqual([]);
    // Las rutas viejas de Cobranza solo redirigen: pasan aunque la sesión no tenga Cobranza.
    expect(puedeVerRuta("/collections/devices", sesion({ devices: "read" }))).toBe(true);
    expect(puedeVerRuta("/collections/alerts", sesion({}))).toBe(true);
    expect(puedeVerRuta("/collections/collectors", sesion({ devices: "read" }))).toBe(false);
    // Costos pasó a Plataforma: la ruta pasa y su página manda a quien no es master a Consumo y plan.
    expect(puedeVerRuta("/costs", sesion({ costs: "read" }))).toBe(true);
    // Los permisos viejos del pack ya no abren Seguridad: el core copió las concesiones (migración 0104).
    expect(puedeVerRuta("/security", sesion({ "pack_cobranza:dispositivos": "write" }))).toBe(false);
  });

  it("las pestañas respetan los permisos", () => {
    const parcial = gruposVisibles({ "pack_commerce": "read" });
    expect(pestanasPara("/commerce", parcial).pestanas.length).toBeGreaterThan(0);
    const sin = gruposVisibles({});
    expect(pestanasPara("/commerce", sin).pestanas).toEqual([]);
  });
});

describe("Agenda en una sola vista (HU-CAL-08)", () => {
  it("Agenda abre en /calendario, su vista es una sola y se ve con el permiso de citas", () => {
    const agenda = grupos.flatMap((g) => g.visible).find((i) => i.label === "Agenda")!;
    expect(agenda.href).toBe("/calendar");
    // La única otra pestaña es Clientes (HU-CRM-12); las rutas viejas siguen sin ser pestañas.
    expect(agenda.tabs?.map((t) => t.href)).toEqual(["/calendar", "/calendar/customers"]);
    expect(puedeVerRuta("/calendar", { permisos: { "pack_calendar:citas": "read" }, esMaster: false, negocioId: "t" })).toBe(true);
    expect(puedeVerRuta("/calendar", { permisos: { "pack_calendar:citas": null }, esMaster: false, negocioId: "t" })).toBe(false);
  });

  it("la pestaña Clientes de Agenda y de Ventas exige `leads`, sin 403 de diseño (HU-CRM-12)", () => {
    const conLeads = { permisos: { leads: "read" }, esMaster: false, negocioId: "t" };
    const sinLeads = { permisos: { "pack_calendar:citas": "read", pack_commerce: "read" }, esMaster: false, negocioId: "t" };
    for (const ruta of ["/calendar/customers", "/commerce/customers"]) {
      expect(puedeVerRuta(ruta, conLeads), ruta).toBe(true);
      expect(puedeVerRuta(ruta, sinLeads), ruta).toBe(false);
    }
    const sinClientes = gruposVisibles(sinLeads.permisos);
    expect(pestanasPara("/calendar", sinClientes).pestanas).toEqual([]);
    expect(pestanasPara("/commerce", sinClientes).pestanas.map((p) => p.label)).not.toContain("Clientes");
  });

  it("en /comercio/aliados (oculta, HU-CRM-03) se ven las pestañas de Ventas sin «Aliados»", () => {
    const ventas = pestanasPara("/commerce/partners", grupos);
    expect(ventas.pestanas.map((p) => p.label)).toEqual(["Resumen", "Pedidos", "Productos", "Categorías", "Promociones", "Clientes"]);
    expect(ventas.ocultas).toEqual(["/commerce/partners", "/commerce/store"]);
    expect(migasPara("/commerce/partners", grupos)).toEqual([
      { label: "Negocio" },
      { label: "Ventas", href: "/commerce" },
      { label: "Aliados" },
    ]);
  });

  it("con el módulo de aliados encendido (VEN-14), Aliados es una pestaña antes de Clientes", () => {
    const ventas = pestanasPara("/commerce/partners", grupos, ["aliados"]);
    expect(ventas.pestanas.map((p) => p.label)).toEqual(["Resumen", "Pedidos", "Productos", "Categorías", "Promociones", "Aliados", "Clientes"]);
    expect(ventas.ocultas).toEqual(["/commerce/store"]);
    // Un módulo que no es el suyo no la muestra.
    expect(pestanasPara("/commerce", grupos, ["otro"]).pestanas.map((p) => p.label)).not.toContain("Aliados");
  });

  it("con la tienda encendida, Tienda es una pestaña de Ventas (HU-TDA-11)", () => {
    expect(pestanasPara("/commerce", grupos, ["tienda"]).pestanas.map((p) => p.label)).toContain("Tienda");
    expect(pestanasPara("/commerce", grupos).pestanas.map((p) => p.label)).not.toContain("Tienda");
  });
});

describe("preferencia de la barra lateral", () => {
  it("sin cookie o con un valor raro, es auto", () => {
    expect(leerModoSidebar(undefined)).toBe("auto");
    expect(leerModoSidebar("lo-que-sea")).toBe("auto");
    expect(leerModoSidebar("plegada")).toBe("plegada");
    expect(cookieModoSidebar("expandida")).toMatch(/^panel_sidebar=expandida; path=\/; max-age=31536000; samesite=lax$/);
  });
});
