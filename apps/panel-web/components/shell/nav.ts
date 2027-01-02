import {
  AlertTriangle,
  Briefcase,
  Building2,
  MapPinned,
  CalendarDays,
  CircleUser,
  Coins,
  CreditCard,
  FlaskConical,
  Gauge,
  House,
  Inbox,
  type LucideIcon,
  Network,
  HandCoins,
  LayoutDashboard,
  LockKeyhole,
  LifeBuoy,
  LogIn,
  MessageSquare,
  MessagesSquare,
  MessageSquareWarning,
  UserRoundPlus,
  PlayCircle,
  Plug,
  Settings,
  ShieldAlert,
  ShieldCheck,
  ShoppingCart,
  UserCog,
  Users,
  Workflow,
  Activity,
  BadgePercent,
  Banknote,
  BarChart3,
  TrendingUp,
  BellRing,
  Bot,
  FileText,
  Gift,
  Handshake,
  Megaphone,
  Layers,
  Package,
  Repeat,
  Scale,
  ScrollText,
  Server,
  Smartphone,
  Sparkles,
  Store,
  Tags,
  Timer,
  Wallet,
} from "lucide-react";
import { localizedList, t } from "@/lib/i18n";

export type NavItem = {
  /**
   * Clave del RBAC del core (ADR-0047). En una entrada con `tabs` no se usa: la entrada se ve
   * si el usuario ve al menos una de sus pestañas.
   */
  section: string;
  label: string;
  /** En una entrada con `tabs`, `gruposVisibles` la reemplaza por la primera pestaña visible. */
  href: string;
  icon: LucideIcon;
  /** false = sección aún servida por el panel clásico (SSR) vía `/legacy`. */
  ready: boolean;
  /** true = enlace al panel clásico (SSR): se marca con ↗. */
  legacy?: boolean;
  /** Subgrupo de pestañas dentro de una entrada (Cobranza: Resumen, Carteras, Actividad, Equipo, Asistente). */
  sub?: string;
  /**
   * true = solo para el admin de plataforma (`role === "master"`), aunque la sección esté en
   * los permisos: un tester actúa como master en la operación pero no gestiona la plataforma.
   */
  soloMaster?: boolean;
  /** No sale en el menú del tester, pero la abre por enlace en solo lectura. */
  testerPorEnlace?: boolean;
  /**
   * Pack de la entrada: con el pack apagado para el negocio se muestra con candado y su
   * página ofrece habilitarlo (ADR-0019).
   */
  pack?: string;
  /**
   * Menú v2 (HU-UX-02, D-37): las páginas de una entrada son sus pestañas, no ítems del
   * menú. Cada ruta del panel es una entrada o una pestaña de una entrada.
   */
  tabs?: NavItem[];
  /**
   * true = página de la entrada que no se muestra como pestaña (HU-UX-08: Bloqueos se crea
   * y se mueve desde el Calendario). Sigue en `rutasDelMenu`, así su ruta queda protegida
   * por su clave de permiso y las migas la ubican.
   */
  oculta?: boolean;
  /**
   * Con `oculta`: módulo opcional del negocio que, encendido, la muestra como pestaña (VEN-14:
   * Aliados con el módulo de aliados). Lo enciende la sección con `PestanasOpcionales`.
   */
  mostrarCon?: string;
  /** Texto en la fila de pestañas, si difiere del nombre de la página (menú, paleta y migas). */
  pestana?: string;
};

export type NavGroupDef = {
  id: string;
  label: string;
  /** Icono del encabezado de la sección (se resalta cuando la sección está activa). */
  icon: LucideIcon;
  items: NavItem[];
};

/** Entrada del menú que agrupa páginas como pestañas. */
function entrada(
  label: string,
  icon: LucideIcon,
  tabs: NavItem[],
  extra: Pick<NavItem, "pack"> = {},
): NavItem {
  return { section: "", label, href: tabs[0].href, icon, ready: true, tabs, ...extra };
}

/**
 * Menú v2 (HU-UX-02, SPEC-12, D-37): una entrada por tarea del negocio y el resto en
 * pestañas. Las rutas no cambian respecto al menú anterior; solo cambia dónde se ven.
 * Las claves `section` son las del RBAC del core (ADR-0047).
 */
export const NAV_GROUPS: NavGroupDef[] = localizedList(() => [
  {
    id: "operacion",
    label: t("Operations"),
    icon: Briefcase,
    items: [
      { section: "dashboard", label: t("Overview"), href: "/dashboard", icon: LayoutDashboard, ready: true },
      entrada(t("Conversations"), MessageSquare, [
        { section: "conversations", label: t("Conversations"), pestana: "Chats", href: "/conversations", icon: MessageSquare, ready: true },
        { section: "escalations", label: t("Escalations"), href: "/escalations", icon: ShieldAlert, ready: true },
      ]),
      // Clientes es una sola sección: la lista y el embudo son vistas de la misma página (rediseño 2026-11).
      { section: "leads", label: t("Customers"), href: "/leads", icon: Users, ready: true },
    ],
  },
  {
    id: "asistente",
    label: t("Your assistant"),
    icon: Sparkles,
    items: [
      entrada(t("Agents"), Bot, [
        { section: "agents", label: t("Agents"), href: "/agents", icon: Bot, ready: true },
        // HU-AOS-26: permisos entre agentes y «Probar una frase» (escribe en `settings`, como el editor).
        { section: "settings", label: t("Collaboration"), href: "/agents/collaboration", icon: Network, ready: true },
        // HU-AOS-29: tablero de fiabilidad (escalamiento, verificador, completitud y consistencia).
        { section: "agents", label: t("Quality"), href: "/agents/quality", icon: Gauge, ready: true },
        // HU-UX-09: probar va en la pestaña Probar de cada agente. La página queda oculta (sin pestaña) pero
        // viva para los enlaces de Primeros pasos y de «Probar plantilla con opciones».
        { section: "connections", label: t("Test assistant"), href: "/assistant", icon: PlayCircle, ready: true, oculta: true },
        // ADR-0178 (pista D0): catálogo de solo lectura de los mensajes al cliente. El backend filtra cada tipo por la
        // sección de su fuente (connections, settings, plugins); la entrada se ve con `connections`, como las plantillas.
        { section: "connections", label: t("Messages"), href: "/messages", icon: MessagesSquare, ready: true },
      ]),
      // Plantillas, Producción y Requisitos de Meta se gestionan desde cada conexión Meta.
      { section: "connections", label: t("Connections"), href: "/connections", icon: Plug, ready: true },
    ],
  },
  {
    id: "negocio",
    label: t("Business"),
    icon: Store,
    items: [
      // HU-CAL-08: Agenda es una sola vista; tipos, horario, agendas y Google se abren en su cajón
      // de ajustes y la cuenta de Google vive en la ficha de su conexión. HU-CRM-12 le suma la
      // pestaña Clientes (la lista exige la sección `leads`, no la de citas).
      entrada(
        t("Scheduling"),
        CalendarDays,
        [
          { section: "pack_calendar:citas", label: t("Appointments"), href: "/calendar", icon: CalendarDays, ready: true },
          { section: "leads", label: t("Customers"), href: "/calendar/customers", icon: Users, ready: true },
        ],
        { pack: "pack_calendar" },
      ),
      entrada(
        t("Sales"),
        ShoppingCart,
        [
          { section: "pack_commerce", label: t("Overview"), href: "/commerce", icon: LayoutDashboard, ready: true },
          // VEN-03: los pedidos son el trabajo de todos los días; van justo después del resumen.
          { section: "pack_commerce", label: t("Orders"), href: "/commerce/orders", icon: ShoppingCart, ready: true },
          { section: "pack_commerce", label: t("Products"), href: "/commerce/products", icon: Package, ready: true },
          { section: "pack_commerce", label: t("Categories"), href: "/commerce/categories", icon: Tags, ready: true },
          { section: "pack_commerce", label: t("Promotions"), href: "/commerce/promotions", icon: BadgePercent, ready: true },
          // HU-CRM-03: los aliados son opcionales por negocio. VEN-14: salen como pestaña solo con el
          // módulo encendido (`comercio/layout.tsx` lo consulta); apagado, la ruta da 404.
          { section: "pack_commerce", label: t("Partners"), href: "/commerce/partners", icon: Handshake, ready: true, oculta: true, mostrarCon: "aliados" },
          // HU-TDA-11: la tienda virtual sale solo si la plataforma la tiene encendida; apagada, la ruta da 404.
          { section: "pack_commerce", label: t("Store"), href: "/commerce/store", icon: Store, ready: true, oculta: true, mostrarCon: "tienda" },
          // HU-CRM-12: clientes con datos de Ventas; la lista exige la sección `leads`.
          { section: "leads", label: t("Customers"), href: "/commerce/customers", icon: Users, ready: true },
        ],
        { pack: "pack_commerce" },
      ),
      // D-43 (SPEC-35): entrada propia, no pestaña de Ventas; solo aparece con la habilidad activa.
      entrada(
        t("Subscriptions"),
        Repeat,
        [
          { section: "pack_subscriptions:suscripciones", label: t("Overview"), href: "/subscriptions", icon: LayoutDashboard, ready: true },
          { section: "pack_subscriptions:suscripciones", label: t("Subscriptions"), href: "/subscriptions/list", icon: Repeat, ready: true },
          { section: "pack_subscriptions:suscripciones", label: t("Plans"), href: "/subscriptions/plans", icon: Layers, ready: true },
          { section: "pack_subscriptions:suscripciones", label: t("Customers"), href: "/subscriptions/customers", icon: Users, ready: true },
          { section: "pack_subscriptions:suscripciones", label: t("Payments"), href: "/subscriptions/payments", icon: Banknote, ready: true },
        ],
        { pack: "pack_subscriptions" },
      ),
      // SPEC-58 (ADR-0221, HU-FAC-05): facturación por negocio. Sección `pack_invoicing`: opt-in, un colaborador
      // sin concesión no la ve (ADR-0169). La configuración es solo del propietario y se llega desde la bandeja.
      entrada(
        t("Invoicing"),
        FileText,
        [
          { section: "pack_invoicing", label: t("Receipts"), href: "/invoicing", icon: FileText, ready: true },
          { section: "pack_invoicing:config", label: t("Settings"), href: "/invoicing/settings", icon: Settings, ready: true, oculta: true },
        ],
        { pack: "pack_invoicing" },
      ),
      // HU-INMO-11 (SPEC-28): inventario y captaciones de la inmobiliaria. Secciones del pack (ADR-0063): un
      // colaborador sin concesión no las ve; el asesor entra a Captaciones y ve solo las suyas.
      entrada(
        t("Real estate"),
        House,
        [
          { section: "pack_inmobiliario:inventario", label: t("Inventory"), href: "/real-estate/inventory", icon: MapPinned, ready: true },
          { section: "pack_inmobiliario:captaciones", label: t("Listing intakes"), href: "/real-estate/listings-intake", icon: Inbox, ready: true },
          { section: "pack_inmobiliario:contratos", label: t("Contracts"), href: "/real-estate/contracts", icon: FileText, ready: true },
          { section: "pack_inmobiliario:kpis", label: "KPIs", href: "/real-estate/kpis", icon: BarChart3, ready: true },
          { section: "pack_inmobiliario:mercado", label: t("Market"), href: "/real-estate/market", icon: TrendingUp, ready: true },
        ],
        { pack: "pack_inmobiliario" },
      ),
      entrada(
        t("Collections"),
        HandCoins,
        [
          { label: t("Overview"), href: "/collections", section: "pack_cobranza:resumen", icon: LayoutDashboard, sub: t("Overview"), ready: true },
          { label: t("Portfolios"), href: "/collections/portfolios", section: "pack_cobranza:carteras", icon: Wallet, sub: t("Portfolios"), ready: true },
          // El cliente es hijo de la cartera: se llega desde su ficha y desde «Buscar cliente» en Carteras.
          { label: t("Customers"), href: "/collections/customers", section: "pack_cobranza:clientes", icon: Users, sub: t("Portfolios"), ready: true, oculta: true },
          { label: t("Payments"), href: "/collections/payments", section: "pack_cobranza:cobros", icon: Banknote, sub: t("Activity"), ready: true },
          { label: t("Promises"), href: "/collections/promises", section: "pack_cobranza:promesas", icon: Handshake, sub: t("Activity"), ready: true },
          { label: t("Reports"), href: "/collections/reports", section: "pack_cobranza:reportes", icon: BarChart3, sub: t("Activity"), ready: true },
          { label: t("Collectors"), href: "/collections/collectors", section: "pack_cobranza:gestores", icon: UserCog, sub: t("Team"), ready: true },
          // Mismo permiso que la Ruta del día, que ya muestra el recorrido del gestor (HU-COB-11).
          { label: t("In the field"), href: "/collections/in-field", section: "pack_cobranza:carteras", icon: MapPinned, sub: t("Team"), ready: true },
          { label: t("Audit log"), href: "/collections/audit", section: "pack_cobranza:auditoria", icon: ScrollText, sub: t("Team"), ready: true },
          { label: t("Agent activity"), href: "/collections/monitoring", section: "pack_cobranza:monitoreo", icon: Activity, sub: t("Assistant"), ready: true },
          { label: t("Negotiation rules"), href: "/collections/rules", section: "pack_cobranza:reglas", icon: Scale, sub: t("Assistant"), ready: true },
        ],
        { pack: "pack_cobranza" },
      ),
    ],
  },
  {
    id: "cuenta",
    label: t("Account"),
    icon: CircleUser,
    items: [
      // Rediseño B (CYP): una sola página con el crédito, el plan y sus pagos. Los costos en dólares
      // (IA y WhatsApp) son del equipo de SolversHub: van en Plataforma.
      { section: "plan", label: t("Usage & plan"), href: "/plan", icon: CreditCard, ready: true },
      { section: "collaborators", label: t("Team"), href: "/collaborators", icon: UserCog, ready: true },
      // SPEC-55 (ADR-0214, HU-REF-11): código y referidos del negocio. Sección `referidos`: solo el owner la recibe.
      { section: "referidos", label: t("Referrals"), href: "/referrals", icon: Gift, ready: true },
      // Seguridad es del negocio, no de un pack (ADR-0174, HU-ACC-04). Rediseño B (SEG): una sola página con
      // los equipos y la actividad; el historial de alertas no es pestaña. Quien solo ve alertas entra al historial.
      entrada(t("Security"), LockKeyhole, [
        { section: "devices", label: t("Security"), href: "/security", icon: Smartphone, ready: true },
        { section: "access_alerts", label: t("Access history"), href: "/security/alerts", icon: BellRing, ready: true, oculta: true },
      ]),
      // Rediseño B (CFG-11): Habilidades y Mensajes fallidos son filas del resumen de Configuración, no
      // pestañas; siguen como rutas del menú para sus permisos, migas y la paleta.
      entrada(t("Settings"), Settings, [
        { section: "settings", label: t("Settings"), pestana: "General", href: "/settings", icon: Settings, ready: true },
        // Automatizaciones del negocio (ADR-0200): crons de los packs que el negocio puede
        // encender/apagar y programar. El colaborador lee por defecto; el dueño puede darle write.
        // HU-CFG-19: se abre como cajón desde Configuración y desde los ajustes de cada módulo; la ruta sigue
        // para el permiso, las migas y el historial de cada automatización.
        { section: "automatizaciones", label: t("Automations"), href: "/settings/automations", icon: Timer, ready: true, oculta: true },
        { section: "plugins", label: t("Skills"), href: "/skills", icon: Workflow, ready: true, oculta: true },
        { section: "settings", label: t("Failed messages"), href: "/dlq", icon: AlertTriangle, ready: true, oculta: true },
      ]),
    ],
  },
  {
    id: "plataforma",
    label: t("Platform"),
    icon: Server,
    items: [
      // Solo master: `tenants` es una sección global (HU-CONN-07 y HU-SH-05).
      entrada(t("Businesses"), Building2, [
        { section: "tenants", label: t("Businesses"), href: "/tenants", icon: Building2, ready: true },
        // Alta automática (HU-SH-07): configuración propia del agente de ventas de SolversHub.
        { section: "tenants", label: t("Auto sign-up"), href: "/tenants/auto-signup", icon: UserRoundPlus, ready: true, soloMaster: true },
      ]),
      entrada(t("Meta app"), ShieldCheck, [
        { section: "tenants", label: t("Meta app"), href: "/platform/meta", icon: ShieldCheck, ready: true },
        { section: "tenants", label: "Embedded Signup", href: "/platform/meta/embedded-signup", icon: LogIn, ready: true },
      ]),
      // Costos técnicos del negocio activo (IA por modelo y WhatsApp por categoría), CYP-07 a 10. Solo master.
      { section: "costs", label: t("Technical costs"), href: "/costs", icon: Coins, ready: true, soloMaster: true },
      // Crons (ADR-0183): catálogo por módulo, historial, ejecución manual y horario. Solo master.
      { section: "tenants", label: "Crons", href: "/platform/crons", icon: Timer, ready: true, soloMaster: true },
      // Reportes de clientes (SPEC-54, ADR-0213): bandeja entre negocios; aprobar regala créditos. Solo master en el
      // menú; la página también la abre el tester por enlace, sin acciones.
      { section: "tenants", label: t("Customer reports"), href: "/platform/feedback", icon: MessageSquareWarning, ready: true, soloMaster: true, testerPorEnlace: true },
      // Referidos (SPEC-55, ADR-0214, HU-REF-12): configuración, interruptor y bandeja de todos los negocios. Solo master.
      { section: "tenants", label: t("Referrals"), href: "/platform/referrals", icon: Megaphone, ready: true, soloMaster: true },
      // Chat de ayuda (SPEC-64, HU-AYU-07): lo que preguntan los negocios y el gasto del mes. Solo master.
      { section: "tenants", label: t("Help chat"), href: "/platform/help", icon: LifeBuoy, ready: true, soloMaster: true },
      // Centro de pruebas (SPEC-30): sección global `qa`, de master y testers (solo en test).
      { section: "qa", label: t("Tests"), href: "/testing", icon: FlaskConical, ready: true },
    ],
  },
]);

/** Grupos que arrancan colapsados: ninguno (el menú v2 es corto). */
export const DEFAULT_COLLAPSED_GROUPS: string[] = [];
