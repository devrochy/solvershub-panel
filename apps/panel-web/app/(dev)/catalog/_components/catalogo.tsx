"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { Bell, Globe, MoreHorizontal, Pencil, Plus, Store, Trash2 } from "lucide-react";

import { BarChart, LineChart, ProgressRing, Sparkline, resumenSerie, type ChartDatum, type ChartSeries } from "@/components/dataviz";
import { FilaNotificacion } from "@/components/notificaciones/fila-notificacion";
import { AvisoDeOnboarding } from "@/components/domain/aviso-de-onboarding";
import { AvisoDeRequisitos } from "@/components/domain/aviso-de-requisitos";
import { CargandoLista } from "@/components/domain/cargando-lista";
import { ChannelBadge, ChannelIcon } from "@/components/domain/channel-icon";
import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { MenuDeFila } from "@/components/domain/menu-de-fila";
import { CONVERSATION_STATUS, PAYMENT_STATUS, StatusBadge } from "@/components/domain/status-badge";
import { TablaResponsiva } from "@/components/domain/tabla-responsiva";
import { SelectorDeHorario } from "@/app/(onboarding)/welcome/_components/selector-de-horario";
import {
  DemoChatSimulado,
  DemoNombreSugerido,
  DemoOpcionesRecomendadas,
  DemoRecorridoEnRuta,
  DemoRutaDeEstaciones,
} from "@/app/(dev)/catalog/_components/ruta-de-lanzamiento";
import {
  DemoBurbuja,
  DemoCelular,
  DemoListaDePreguntas,
  DemoNivelDeIa,
  DemoOpcionesAvanzadas,
  DemoUltimaPrueba,
} from "@/app/(dev)/catalog/_components/una-pregunta-a-la-vez";
import { TarjetaElegible } from "@/components/ui/elegibles";
import { BarraDePasos } from "@/components/ui/barra-de-pasos";
import { VistaPreviaWhatsApp } from "@/components/domain/agentes/recorrido/vista-previa-whatsapp";
import { conversacionDeHabilidad } from "@/lib/vista-previa";
import { Marca } from "@/components/ui/marca";
import { HORARIO_INICIAL, type HorarioElegido } from "@/lib/onboarding";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { Button } from "@/components/ui/button";
import { CampoTelefono } from "@/components/ui/campo-telefono";
import { Checkbox } from "@/components/ui/checkbox";
import { ConfirmProvider, useConfirm } from "@/components/ui/confirm";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Dropzone } from "@/components/ui/dropzone";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { NotificacionItem } from "@/lib/api/types";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { FormFeedback } from "@/components/ui/form-feedback";
import { Input } from "@/components/ui/input";
import { InputNumero } from "@/components/ui/input-numero";
import { InputPassword } from "@/components/ui/input-password";
import { Kbd } from "@/components/ui/kbd";
import { KpiTile } from "@/components/ui/kpi-tile";
import { ListaDeFrases } from "@/components/ui/lista-de-frases";
import { PageHeader } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { RadioGroup } from "@/components/ui/radio-group";
import { SearchInput } from "@/components/ui/search-input";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Select } from "@/components/ui/select";
import { SelectConIcono } from "@/components/ui/select-con-icono";
import { Contador } from "@/components/ui/contador";
import { EstadoDeError } from "@/components/ui/estado-de-error";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { TabLinks } from "@/components/ui/tab-links";
import { Tabs } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { Stepper } from "@/components/ui/stepper";
import type { Requirement } from "@/lib/api/types";
import { textoDeAvance } from "@/lib/agente-asistente";
import { toast } from "@/lib/toast-store";
import { cn } from "@/lib/utils";
import { localizedList, t as texto } from "@/lib/i18n";

type Fila = { id: string; cliente: string; estado: "al_dia" | "mora"; saldo: string };

const FILAS: Fila[] = [
  { id: "1", cliente: "Ana Prueba", estado: "al_dia", saldo: "$ 120.000" },
  { id: "2", cliente: "Luis Prueba", estado: "mora", saldo: "$ 480.500" },
  { id: "3", cliente: "Marta Prueba", estado: "al_dia", saldo: "$ 75.000" },
];

const REQUISITOS_EJEMPLO = localizedList(() => [
  { skill: "pack_commerce", kind: "sin_contenido", content: "catalogo", title: texto("Catalog"), explanation: "" },
] as unknown as Requirement[]);

const COLUMNAS: Column<Fila>[] = localizedList(() => [
  { key: "cliente", header: texto("Customer"), cell: (f) => f.cliente },
  {
    key: "estado",
    header: texto("Status"),
    cell: (f) =>
      f.estado === "mora" ? <Badge variant="danger">{texto("Past due")}</Badge> : <Badge variant="success">{texto("Up to date")}</Badge>,
  },
  { key: "saldo", header: texto("Balance"), cell: (f) => f.saldo, align: "right", info: texto("Outstanding balance with interest.") },
]);

// Datos de prueba de los gráficos (HU-DS-06): 14 días de conversaciones por canal.
const CANALES: ChartSeries[] = localizedList(() => [
  { key: "whatsapp", label: "WhatsApp" },
  { key: "web", label: texto("Web chat") },
  { key: "instagram", label: "Instagram" },
]);
const BASE = [
  [118, 42, 20], [132, 47, 18], [127, 51, 25], [141, 49, 27], [156, 58, 24], [98, 33, 15], [84, 29, 12],
  [137, 52, 28], [149, 55, 31], [162, 61, 29], [158, 64, 34], [171, 66, 33], [112, 40, 21], [95, 35, 17],
];
const CONVERSACIONES: ChartDatum[] = BASE.map(([whatsapp, web, instagram], i) => ({
  x: new Date(Date.UTC(2026, 8, 28 + i)).toISOString().slice(0, 10),
  values: { whatsapp, web, instagram },
}));
const TOTAL: ChartDatum[] = CONVERSACIONES.map((d) => ({
  x: d.x,
  values: { total: (d.values.whatsapp ?? 0) + (d.values.web ?? 0) + (d.values.instagram ?? 0) },
}));
const RECAUDO: ChartDatum[] = localizedList(() => [
  { x: texto("Mon"), values: { recaudo: 1_850_000, meta: 2_000_000 } },
  { x: texto("Tue"), values: { recaudo: 2_240_000, meta: 2_000_000 } },
  { x: texto("Wed"), values: { recaudo: 1_420_000, meta: 2_000_000 } },
  { x: texto("Thu"), values: { recaudo: 2_610_000, meta: 2_500_000 } },
  { x: texto("Fri"), values: { recaudo: 3_080_000, meta: 2_500_000 } },
]);
const SPARK = TOTAL.slice(-7).map((d) => d.values.total ?? null);

/** El tema que se ve en el celular, donde no caben los dos lado a lado. */
const TemaEnCelular = createContext<"sh-light" | "sh-dark">("sh-dark");

/**
 * Una pieza del catálogo: cuándo usarla, cuándo no, de dónde sale, y su vista en claro y oscuro
 * lado a lado (en el celular, el tema elegido arriba).
 */
function Seccion({
  id,
  titulo,
  cuando,
  no,
  piezas,
  apilada = false,
  children,
}: {
  id: string;
  titulo: string;
  cuando: string;
  no?: string;
  piezas: string;
  /** Claro y oscuro uno debajo del otro, a todo el ancho (piezas que necesitan espacio). */
  apilada?: boolean;
  children: ReactNode;
}) {
  const temaCelular = useContext(TemaEnCelular);
  return (
    <section id={id} aria-labelledby={`sec-${id}`} className="flex scroll-mt-6 flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h3 id={`sec-${id}`} className="font-display text-sh-block text-headline">
          {titulo}
        </h3>
        <p className="max-w-3xl text-sm text-body">
          <span className="font-medium text-headline">{texto("Use it when")}</span> {cuando}
        </p>
        {no && <p className="max-w-3xl text-sm text-text-soft">{texto("Don't use it for {no}", { no })}</p>}
        <p className="font-mono text-sh-caption text-text-soft">{piezas}</p>
      </div>
      <div className={cn("grid gap-4", !apilada && "lg:grid-cols-2")}>
        {(["sh-light", "sh-dark"] as const).map((tema) => (
          <div
            key={tema}
            data-theme={tema}
            className={cn(
              "flex min-w-0 flex-col gap-4 rounded-lg border border-border-soft bg-bg p-5 text-headline",
              tema !== temaCelular && "hidden lg:flex",
            )}
          >
            <p className="text-xs text-text-soft">{tema === "sh-light" ? texto("Light") : texto("Dark")}</p>
            {children}
          </div>
        ))}
      </div>
    </section>
  );
}

export type Grupo = { id: string; titulo: string; piezas: { id: string; titulo: string }[] };

/** El índice: las piezas agrupadas por lo que hace quien usa el panel. El test de accesibilidad corre axe por grupo. */
export const GRUPOS: Grupo[] = localizedList(() => [
  {
    id: "mostrar",
    titulo: texto("Show"),
    piezas: [
      { id: "tabla", titulo: texto("Table||tabla") },
      { id: "cifras", titulo: texto("Figures") },
      { id: "graficos", titulo: texto("Charts") },
      { id: "etiquetas", titulo: texto("Labels and counters") },
      { id: "canales", titulo: texto("Channels") },
      { id: "avatares", titulo: texto("Avatars and shortcuts") },
    ],
  },
  {
    id: "pedir",
    titulo: texto("Ask and act"),
    piezas: [
      { id: "botones", titulo: texto("Buttons") },
      { id: "formularios", titulo: texto("Fields") },
      { id: "selectores", titulo: texto("Selectors and switches") },
      { id: "numeros", titulo: texto("Number, phone and password") },
      { id: "frases", titulo: texto("Phrases") },
      { id: "avance", titulo: texto("Progress, steps and files") },
    ],
  },
  {
    id: "avisar",
    titulo: texto("Notify"),
    piezas: [
      { id: "errores", titulo: texto("Errors") },
      { id: "vacios", titulo: texto("Empty states and loading") },
      { id: "confirmar", titulo: texto("Confirm and notices") },
      { id: "notificaciones", titulo: texto("Notifications") },
    ],
  },
  {
    id: "navegar",
    titulo: texto("Navigate"),
    piezas: [
      { id: "cabecera", titulo: texto("Page header") },
      { id: "vistas", titulo: texto("Choose a view") },
      { id: "menu-de-fila", titulo: texto("Row menu") },
      { id: "paginacion", titulo: texto("Pagination||paginacion") },
      { id: "capas", titulo: texto("Menus, panels and dialogs") },
    ],
  },
  {
    id: "marca",
    titulo: texto("Brand and paths"),
    piezas: [
      { id: "primer-uso", titulo: texto("First-run wizard") },
      { id: "creacion-de-agentes", titulo: texto("Agent creation wizard") },
      { id: "recorrido-del-agente", titulo: texto("Agent path") },
    ],
  },
  {
    id: "ruta",
    titulo: texto("Launch path"),
    piezas: [
      { id: "ruta-estaciones", titulo: texto("Path of stops") },
      { id: "ruta-opciones", titulo: texto("Option with icon and Recommended") },
      { id: "ruta-nombre", titulo: texto("Suggested name") },
      { id: "ruta-chat", titulo: texto("Simulated chat per stop") },
      { id: "ruta-preguntas", titulo: texto("One question at a time") },
      { id: "ruta-avanzadas", titulo: texto("Advanced options") },
      { id: "ruta-celular", titulo: texto("Phone with channels") },
      { id: "ruta-burbuja", titulo: texto("“Test the chat” bubble") },
      { id: "ruta-ultima-prueba", titulo: texto("Last test on the phone") },
      { id: "ruta-nivel-ia", titulo: texto("AI level at stop 5") },
      { id: "ruta-cascaron", titulo: texto("Path in route layout") },
    ],
  },
]);

/** Título de un grupo del índice. */
function TituloDeGrupo({ grupo }: { grupo: Grupo }) {
  return (
    <h2 id={grupo.id} className="scroll-mt-6 border-b border-border-soft pb-2 font-display text-sh-h1 text-headline">
      {grupo.titulo}
    </h2>
  );
}

/** Demostración de la confirmación: necesita su propio proveedor para vivir en el catálogo. */
function DemoConfirmar() {
  const confirmar = useConfirm();
  const [resultado, setResultado] = useState<string | null>(null);
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          onClick={async () => {
            const ok = await confirmar({
              title: texto("Delete this customer?"),
              description: texto("Their history is deleted and this can't be undone."),
              confirmLabel: texto("Delete customer"),
              destructive: true,
            });
            setResultado(ok ? texto("Customer deleted.") : null);
          }}
        >
          {texto("Delete customer")}
        </Button>
        <Button variant="outline" onClick={() => toast.success(texto("Changes saved."))}>
          {texto("Success notice")}
        </Button>
        <Button variant="outline" onClick={() => toast.error(texto("Couldn't save. Try again."))}>
          {texto("Error notice")}
        </Button>
      </div>
      <FormFeedback success={resultado} />
    </div>
  );
}

/** Tarjeta de demostración: título, período y el gráfico (el `ChartCard` real es de HU-DS-07). */
function TarjetaDeGrafico({ titulo, periodo, children }: { titulo: string; periodo: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border-soft bg-surface p-5">
      <div>
        <h3 className="font-display text-sh-block text-headline">{titulo}</h3>
        <p className="text-sh-caption text-text-soft">{periodo}</p>
      </div>
      {children}
    </div>
  );
}

const AHORA_DE_MUESTRA = new Date("2026-10-25T15:00:00Z");
const NOTIFICACIONES_DE_MUESTRA: NotificacionItem[] = localizedList(() => [
  { id: "n1", event_key: "core.escalation", category: "conversaciones", severity: "critical", title: texto("New escalation"), body: texto("A customer asked for a human and the conversation was escalated."), target: { entity: "conversacion", id: "c1", section: "escalations" }, data: {}, created_at: "2026-10-25T14:55:00Z", read: false },
  { id: "n2", event_key: "commerce.pedido_nuevo", category: "ventas", severity: "success", title: texto("New order||pedido-nuevo"), body: texto("The assistant took order P-1042."), target: { entity: "pedido", id: "p1", section: "pack_commerce" }, data: {}, created_at: "2026-10-25T13:00:00Z", read: false },
  { id: "n3", event_key: "subs.pago_sin_aplicar", category: "cobros", severity: "warning", title: texto("Unapplied payment"), body: texto("A payment arrived that couldn't be matched to a subscription."), target: { entity: "cobro", id: "k1", section: "pack_subscriptions" }, data: {}, created_at: "2026-10-24T20:00:00Z", read: true },
  { id: "n4", event_key: "calendar.cita_nueva", category: "agenda", severity: "info", title: texto("New appointment||cita-nueva"), body: texto("An appointment was booked for tomorrow at 9:00."), target: { entity: "cita", id: "a1", section: "pack_calendar" }, data: {}, created_at: "2026-10-23T12:00:00Z", read: true },
  { id: "n5", event_key: "core.connection_token_expiring", category: "sistema", severity: "warning", title: texto("Your connection's access expires soon"), body: texto("Reconnect it in Connections before that date."), target: { entity: "conexion", id: "x1", section: "connections" }, data: {}, created_at: "2026-10-20T12:00:00Z", read: true },
]);

export function Catalogo() {
  const [casilla, setCasilla] = useState<boolean | "indeterminate">("indeterminate");
  const [plan, setPlan] = useState("basico");
  const [segmento, setSegmento] = useState("");
  const [largo, setLargo] = useState("normal");
  const [horario, setHorario] = useState<HorarioElegido | null>(HORARIO_INICIAL);
  const [tipoNegocio, setTipoNegocio] = useState("ventas");
  const [busqueda, setBusqueda] = useState("");
  const [pestana, setPestana] = useState("identidad");
  const [canales, setCanales] = useState<string[]>(CANALES.map((c) => c.key));
  const [canal, setCanal] = useState("tienda");
  const [aviso, setAviso] = useState(true);
  const [cupo, setCupo] = useState(500);
  const [indicativo, setIndicativo] = useState("+57");
  const [telefono, setTelefono] = useState("300 123 4567");
  const [frasesDemo, setFrasesDemo] = useState([texto("I want to talk to someone"), texto("plan price")]);
  const [temaCelular, setTemaCelular] = useState<"sh-light" | "sh-dark">("sh-dark");
  const [pasoDemo, setPasoDemo] = useState("voz");
  const [agendaActiva, setAgendaActiva] = useState(true);

  return (
    <TemaEnCelular.Provider value={temaCelular}>
      <div className="mx-auto flex w-full max-w-[1440px] gap-10 px-4 py-8 md:px-6">
        <nav aria-label={texto("Kit components")} className="sticky top-6 hidden max-h-[calc(100dvh-3rem)] w-56 shrink-0 self-start overflow-y-auto lg:block">
          {GRUPOS.map((g) => (
            <div key={g.id} className="mb-4">
              <a href={`#${g.id}`} className="block px-3 pb-1 text-xs font-medium uppercase tracking-[0.06em] text-text-soft hover:text-headline">
                {g.titulo}
              </a>
              <ul>
                {g.piezas.map((pz) => (
                  <li key={pz.id}>
                    <a href={`#${pz.id}`} className="block rounded-md px-3 py-1.5 text-sm text-body hover:bg-hover hover:text-headline">
                      {pz.titulo}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        <main className="flex min-w-0 flex-1 flex-col gap-10">
          <header className="flex flex-col gap-2">
            <Breadcrumbs items={[{ label: texto("Development") }, { label: texto("Component catalog") }]} />
            <h1 className="font-display text-sh-h1 text-headline">{texto("Component catalog")}</h1>
            <p className="max-w-2xl text-sm text-body">
              {texto("The panel kit sorted by what you do with each component, with when to use it and its light and dark views. It only exists with PANEL_CATALOGO=1. Rules in DESIGN.md.")}
            </p>
            <div className="mt-2 flex flex-col gap-3 lg:hidden">
              <Field label={texto("Go to")} htmlFor="cat-ir-a">
                <Select
                  id="cat-ir-a"
                  defaultValue=""
                  onChange={(e) => document.getElementById(e.target.value)?.scrollIntoView({ block: "start" })}
                >
                  <option value="" disabled>
                    {texto("Pick a component")}
                  </option>
                  {GRUPOS.map((g) => (
                    <optgroup key={g.id} label={g.titulo}>
                      {g.piezas.map((pz) => (
                        <option key={pz.id} value={pz.id}>
                          {pz.titulo}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </Select>
              </Field>
              <SegmentedControl
                label={texto("Theme of the views")}
                value={temaCelular}
                onChange={(v) => setTemaCelular(v as "sh-light" | "sh-dark")}
                options={[
                  { value: "sh-dark", label: texto("Dark") },
                  { value: "sh-light", label: texto("Light") },
                ]}
              />
            </div>
          </header>

          <TituloDeGrupo grupo={GRUPOS[0]} />
          <Seccion
            id="tabla"
            titulo={texto("Table||tabla")}
            cuando={texto("you compare rows of the same kind. On a phone each row becomes a card and nothing gets split.")}
            no="una sola cosa con sus datos: eso es una ficha."
            piezas="TablaResponsiva · DataTable"
          >
            <TablaResponsiva
              etiqueta={texto("Test customers")}
              columns={COLUMNAS}
              rows={FILAS}
              getRowKey={(f) => f.id}
              getRowHref={() => "#"}
              getRowLabel={(f) => texto("Open {cliente}'s profile", { cliente: f.cliente })}
              caption={texto("Test customers")}
              filaCelular={(f) => ({
                titulo: f.cliente,
                detalle: f.estado === "mora" ? <Badge variant="danger">{texto("Past due")}</Badge> : <Badge variant="success">{texto("Up to date")}</Badge>,
                fin: f.saldo,
                href: "#",
              })}
            />
            <DataTable columns={COLUMNAS} rows={[]} getRowKey={(f) => f.id} loading loadingRows={2} />
            <DataTable
              columns={COLUMNAS}
              rows={[]}
              getRowKey={(f) => f.id}
              emptyTitle={texto("No customers yet||no-hay")}
              emptyDescription={texto("Once you record the first one, it shows up here.")}
              emptyAction={<Button size="sm">{texto("Record customer")}</Button>}
            />
            <DataTable
              columns={COLUMNAS}
              rows={[]}
              getRowKey={(f) => f.id}
              error={texto("The server didn't respond. Check your connection and try again.")}
              errorAction={<Button size="sm" variant="outline">{texto("Retry")}</Button>}
            />
          </Seccion>
          <Seccion
            id="cifras"
            titulo={texto("Figures")}
            cuando={texto("a figure sums up how something is going; the delta says what it's compared against. The “hero” one is one per screen.")}
            no={texto("lists of numbers: that's a table.")}
            piezas="KpiTile"
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <KpiTile label={texto("Conversations (7 days)")} value="1.284" delta={{ value: 12, versus: texto("the previous 7 days") }} />
              <KpiTile
                label={texto("Past-due customers")}
                value="8"
                delta={{ value: 14.5, versus: texto("last week") }}
                polarity="up-bad"
              />
              <KpiTile
                className="sm:col-span-2"
                size="hero"
                label={texto("Conversations (7 days) · hero")}
                value="1.284"
                delta={{ value: 12, versus: texto("the previous 7 days") }}
                sparkline={<Sparkline values={SPARK} height={56} area label={texto("Conversations: {resumenSerie}", { resumenSerie: resumenSerie(SPARK) })} />}
              />
              <KpiTile label={texto("Collected today||recaudo-de-hoy")} loading />
              <KpiTile label={texto("Plan usage")} error={texto("Couldn't calculate usage.")} />
            </div>
          </Seccion>
          <Seccion
            id="graficos"
            titulo={texto("Charts")}
            cuando={texto("the shape over time or the comparison matters, with “View table” to read the data.")}
            no="un solo valor: eso es una cifra."
            piezas="components/dataviz"
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <KpiTile
                label={texto("Conversations (7 days)")}
                value="1.284"
                delta={{ value: 12, versus: texto("the previous 7 days") }}
                sparkline={<Sparkline values={SPARK} />}
              />
              <KpiTile
                label={texto("Escalations (7 days)")}
                value="31"
                delta={{ value: -8, versus: texto("the previous 7 days") }}
                polarity="up-bad"
                sparkline={<Sparkline values={[9, 7, 8, 5, 4, 6, 3]} area />}
              />
            </div>
            {/* Filtro de la página, arriba de lo que afecta (nunca dentro de la tarjeta del gráfico). */}
            <div className="flex flex-wrap gap-2" role="group" aria-label={texto("Visible channels")}>
              {CANALES.map((c) => {
                const activo = canales.includes(c.key);
                return (
                  <Button
                    key={c.key}
                    size="sm"
                    variant="outline"
                    aria-pressed={activo}
                    className={activo ? "bg-hover" : "text-text-soft"}
                    onClick={() =>
                      setCanales((v) => (activo ? (v.length > 1 ? v.filter((k) => k !== c.key) : v) : [...v, c.key]))
                    }
                  >
                    {c.label}
                  </Button>
                );
              })}
            </div>
            <TarjetaDeGrafico titulo={texto("Conversations by channel")} periodo={texto("Last 14 days")}>
              <LineChart title={texto("Conversations by channel")} series={CANALES} data={CONVERSACIONES} visibleKeys={canales} />
            </TarjetaDeGrafico>
            <TarjetaDeGrafico titulo={texto("Service trend")} periodo={texto("Last 14 days · one series with area")}>
              <LineChart title={texto("Total conversations")} series={[{ key: "total", label: texto("Conversations") }]} data={TOTAL} area height={200} />
            </TarjetaDeGrafico>
            <TarjetaDeGrafico titulo={texto("Amount collected vs goal")} periodo={texto("This week")}>
              <BarChart
                title={texto("Amount collected vs goal by day")}
                series={[
                  { key: "recaudo", label: texto("Amount collected") },
                  { key: "meta", label: "Meta" },
                ]}
                data={RECAUDO}
                yFormat="currency"
                xHeader={texto("Day")}
              />
            </TarjetaDeGrafico>
            <TarjetaDeGrafico titulo={texto("Amount collected by day")} periodo={texto("This week · one series")}>
              <BarChart
                title={texto("Amount collected by day")}
                series={[{ key: "recaudo", label: texto("Amount collected") }]}
                data={RECAUDO}
                yFormat="currency"
                xHeader={texto("Day")}
                height={200}
              />
            </TarjetaDeGrafico>
            <div className="flex flex-wrap items-start gap-6 rounded-lg border border-border-soft bg-surface p-5">
              <ProgressRing label={texto("Plan conversations")} value={900} max={2000} caption={texto("900 of 2,000")} />
              <ProgressRing label={texto("Template messages")} value={1700} max={2000} caption={texto("1,700 of 2,000 · warning")} />
              <ProgressRing label={texto("Collaborators")} value={7} max={6} caption={texto("7 of 6 · exceeded")} />
              <ProgressRing label={texto("This month's usage")} value={62} size={96} caption={texto("Large size")} />
              <div className="flex min-w-40 flex-1 flex-col gap-1">
                <p className="text-sh-caption text-body">{texto("Standalone sparkline (announced with its summary)")}</p>
                <Sparkline values={SPARK} label={texto("This week's conversations: {resumenSerie}", { resumenSerie: resumenSerie(SPARK) })} height={40} />
              </div>
            </div>
          </Seccion>
          <Seccion
            id="etiquetas"
            titulo={texto("Labels and counters")}
            cuando={texto("you say what state something is in, with an icon and a word; the counter says how many are waiting.")}
            no="acciones: una etiqueta no se pulsa."
            piezas="Badge · StatusBadge · Contador"
          >
            <div className="flex flex-wrap gap-2">
              <Badge>Neutral</Badge>
              <Badge variant="accent">{texto("New")}</Badge>
              <Badge variant="info">{texto("Scheduled||programado")}</Badge>
              <Badge variant="success">{texto("Up to date")}</Badge>
              <Badge variant="warning">{texto("Due soon")}</Badge>
              <Badge variant="danger">{texto("Past due")}</Badge>
            </div>
            <div className="flex flex-wrap gap-2">
              <StatusBadge value="escalated" map={CONVERSATION_STATUS} />
              <StatusBadge value="approved" map={PAYMENT_STATUS} />
              <StatusBadge value="declined" map={PAYMENT_STATUS} />
            </div>
            <div className="flex items-center gap-4">
              <Contador valor={2} etiqueta={texto("2 unread messages")} />
              <Contador valor={120} etiqueta={texto("More than 99 unread messages")} />
              <Contador valor={1} tamano="sm" etiqueta={texto("1 note")} />
              <Contador valor={3} tono="alerta" etiqueta={texto("3 notices")} />
            </div>
          </Seccion>
          <Seccion
            id="canales"
            titulo={texto("Channels")}
            cuando={texto("you say where a conversation comes in or goes out: official logo, framed and in the brand's tone.")}
            piezas="ChannelIcon · ChannelBadge"
          >
            <div className="flex flex-wrap items-center gap-3">
              <ChannelIcon id="whatsapp" size="lg" />
              <ChannelIcon id="instagram" size="lg" />
              <ChannelIcon id="messenger" size="lg" />
              <ChannelIcon id="webchat" size="lg" />
              <ChannelIcon id="whatsapp" size="sm" />
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <ChannelBadge id="whatsapp" />
              <ChannelBadge id="instagram" />
              <ChannelBadge id="webchat" label={texto("Web chat")} />
            </div>
          </Seccion>
          <Seccion
            id="avatares"
            titulo={texto("Avatars and shortcuts")}
            cuando={texto("you show who it is (person or business) or a keyboard shortcut.")}
            piezas="Avatar · Kbd"
          >
            <div className="flex flex-wrap items-center gap-3">
              <Avatar name="Ana Prueba" size="xs" />
              <Avatar name="Luis Prueba" size="sm" status="online" />
              <Avatar name="Marta" size="md" status="offline" />
              <Avatar name="Negocio de prueba" size="lg" />
              <Kbd keys={["Ctrl", "K"]} />
              <Kbd keys={["/"]} />
            </div>
          </Seccion>
          <TituloDeGrupo grupo={GRUPOS[1]} />
          <Seccion
            id="botones"
            titulo={texto("Buttons")}
            cuando={texto("someone does something. The button says what happens and the primary one (accent) is one per screen.")}
            no={texto("going to another page: that's a link.")}
            piezas="Button"
          >
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="accent">
                <Plus className="h-4 w-4" aria-hidden />
                {texto("Create portfolio")}
              </Button>
              <Button>{texto("Save")}</Button>
              <Button variant="outline">{texto("Cancel")}</Button>
              <Button variant="ghost">{texto("View details||detalle")}</Button>
              <Button variant="danger">{texto("Delete")}</Button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm">{texto("Small")}</Button>
              <Button size="lg">{texto("Large")}</Button>
              <Button loading>{texto("Saving")}</Button>
              <Button disabled>{texto("Disabled||deshabilitado")}</Button>
              <Button variant="outline" size="icon" aria-label={texto("Notifications")}>
                <Bell className="h-4 w-4" aria-hidden />
              </Button>
            </div>
          </Seccion>
          <Seccion
            id="formularios"
            titulo={texto("Fields")}
            cuando="pides un dato escrito: etiqueta, ayuda y error van unidos al control."
            no={texto("showing data that can't be changed: write it as text.")}
            piezas="Field · Input · SearchInput · Checkbox · RadioGroup"
          >
            <Field label={texto("Business name")} htmlFor="cat-nombre" help={texto("How your customers see you.")} required>
              <Input id="cat-nombre" defaultValue="Tienda de prueba" />
            </Field>
            <Field label={texto("Email")} htmlFor="cat-correo" error={texto("Enter a valid email, for example ana@correo.com.")}>
              <Input id="cat-correo" defaultValue="ana@" aria-invalid />
            </Field>
            <Field label={texto("Disabled||deshabilitado")} htmlFor="cat-off">
              <Input id="cat-off" disabled defaultValue="No se puede editar" />
            </Field>
            <SearchInput label={texto("Search customers")} value={busqueda} onChange={setBusqueda} placeholder={texto("Search")} shortcut="/" />
            <Checkbox id="cat-casilla" label={texto("Select all")} checked={casilla} onCheckedChange={setCasilla} />
            <Checkbox id="cat-casilla-off" label={texto("Disabled option")} checked={false} disabled />
            <RadioGroup
              label="Plan"
              name="cat-plan"
              value={plan}
              onValueChange={setPlan}
              options={[
                { value: "free", label: "Free", description: texto("For testing.") },
                { value: "basico", label: texto("Basic"), description: texto("12,000 credits per month.") },
              ]}
            />
          </Seccion>
          <Seccion
            id="selectores"
            titulo={texto("Selectors and switches")}
            cuando={texto("you choose among known options; the switch turns on or off something that applies immediately.")}
            no="2 a 5 filtros de una lista: eso es un control segmentado."
            piezas="Select · SelectConIcono · Switch"
          >
            <Field label={texto("ID type")} htmlFor="cat-doc">
              <Select id="cat-doc" defaultValue="cc">
                <option value="cc">{texto("Citizenship ID")}</option>
                <option value="nit">NIT</option>
                <option value="ce">{texto("Foreigner ID")}</option>
              </Select>
            </Field>
            <SelectConIcono
              label={texto("Where it serves")}
              value={canal}
              onChange={setCanal}
              options={[
                { value: "tienda", label: texto("In the store||la-tienda"), icono: <Store className="h-4 w-4" aria-hidden />, descripcion: texto("The customer comes to the shop.") },
                { value: "web", label: texto("Online"), icono: <Globe className="h-4 w-4" aria-hidden />, descripcion: texto("By chat or video call.") },
              ]}
            />
            <div className="flex items-center justify-between gap-4">
              <span className="text-sm text-body">{texto("Notify the customer a day before")}</span>
              <Switch checked={aviso} onCheckedChange={setAviso} aria-label={texto("Notify the customer a day before")} />
            </div>
          </Seccion>
          <Seccion
            id="numeros"
            titulo={texto("Number, phone and password")}
            cuando={texto("you ask for a number with limits, a phone with its country or a password that can be shown.")}
            no={texto("money already calculated: show it with formatCop.")}
            piezas="InputNumero · CampoTelefono · InputPassword"
          >
            <Field label={texto("Conversation quota")} htmlFor="cat-cupo" help={texto("From 0 to 5,000.")}>
              <InputNumero id="cat-cupo" value={cupo} onValueChange={setCupo} min={0} max={5000} step={100} />
            </Field>
            <CampoTelefono indicativo={indicativo} numero={telefono} onIndicativo={setIndicativo} onNumero={setTelefono} id="cat-telefono" />
            <Field label={texto("Password")} htmlFor="cat-clave" help={texto("At least 10 characters.")}>
              <InputPassword id="cat-clave" defaultValue="una-clave-larga" autoComplete="new-password" />
            </Field>
          </Seccion>
          <Seccion
            id="frases"
            titulo={texto("Phrases")}
            cuando={texto("you ask for several short phrases (keywords, phrases that hand off to a person).")}
            no={texto("long text: that's a text area.")}
            piezas="ListaDeFrases"
          >
            <ListaDeFrases
              id="cat-frases"
              frases={frasesDemo}
              onChange={setFrasesDemo}
              placeholder={texto("Type a phrase and press Enter")}
              agregarLabel={texto("Add phrase")}
            />
          </Seccion>
          <Seccion
            id="avance"
            titulo={texto("Progress, steps and files")}
            cuando={texto("you show how much is left, a step-by-step path or you ask for a file.")}
            piezas="Progress · Stepper · Dropzone"
          >
            <div className="flex flex-col gap-3 rounded-lg border border-border-soft bg-surface p-5">
              <Progress label={texto("Simple progress")} value={42} max={100} />
              <Progress
                label={texto("Progress by status")}
                value={24}
                max={40}
                segments={[
                  { key: "ok", value: 18, label: "OK", tone: "success" },
                  { key: "falla", value: 3, label: texto("Fail"), tone: "danger" },
                  { key: "bloqueada", value: 2, label: texto("Blocked||bloqueada"), tone: "warning" },
                  { key: "en_curso", value: 1, label: texto("In progress"), tone: "info" },
                ]}
              />
              <Progress size="sm" label={texto("Thin bar")} value={7} max={10} />
            </div>
            <div className="rounded-lg border border-border-soft bg-surface p-5">
              <Stepper
                label={texto("Sample steps")}
                onSelect={() => {}}
                steps={[
                  { id: "1", title: texto("Press Ctrl+K"), description: texto("Expected: the palette opens"), state: "complete", stateLabel: texto("Approved") },
                  { id: "2", title: texto("Type “prom”"), state: "current", content: <p className="text-sm text-body">{texto("Content of the active step.")}</p> },
                  { id: "3", title: texto("Press Enter"), state: "upcoming" },
                  { id: "4", title: texto("Check focus"), state: "error", stateLabel: texto("Fail") },
                  { id: "5", title: texto("Skipped step"), state: "skipped", stateLabel: texto("Skipped||omitido") },
                ]}
              />
            </div>
            <Dropzone accept={["image/png", "image/jpeg"]} maxBytes={5 * 1024 * 1024} hint="PNG o JPG de hasta 5 MB." onFiles={() => {}} />
          </Seccion>
          <TituloDeGrupo grupo={GRUPOS[2]} />
          <Seccion
            id="errores"
            titulo={texto("Errors")}
            cuando={texto("something failed. If a page or block didn't load: ErrorDeCarga, with “Retry”. Inside a form: FormFeedback, next to what needs fixing.")}
            no={texto("a lone red line: color never stands alone.")}
            piezas="ErrorDeCarga · EstadoDeError · FormFeedback"
          >
            <ErrorDeCarga titulo={texto("We couldn't load the conversations")} detalle="502 · upstream timeout" />
            <EstadoDeError
              forma="en-linea"
              titulo={texto("We couldn't load the conversations")}
              descripcion={texto("Check your connection and try again.")}
              accion={<Button size="sm">{texto("Retry")}</Button>}
            />
            <FormFeedback error={texto("Enter a valid email, for example ana@correo.com.")} />
            <FormFeedback success={texto("Changes saved.")} />
          </Seccion>
          <Seccion
            id="vacios"
            titulo={texto("Empty states and loading")}
            cuando={texto("there's nothing yet (invite action) or the data is on its way (the shape of what's coming).")}
            no={texto("writing “Loading…”.")}
            piezas="EmptyState · Skeleton · CargandoLista"
          >
            <EmptyState
              title={texto("Connect WhatsApp to get started")}
              description={texto("Once your number is connected, you'll see the conversations here.")}
              action={<Button size="sm">{texto("Connect WhatsApp")}</Button>}
            />
            <Skeleton lines={3} />
            <CargandoLista que={texto("the customers")} filas={3} />
          </Seccion>
          <Seccion
            id="confirmar"
            titulo={texto("Confirm and notices")}
            cuando={texto("an action can't be undone (confirm and explain the consequence) or something finished (a brief notice).")}
            no={texto("actions that can be undone: the notice is enough there.")}
            piezas="useConfirm · toast"
          >
            <ConfirmProvider>
              <DemoConfirmar />
            </ConfirmProvider>
          </Seccion>
          <Seccion
            id="notificaciones"
            titulo={texto("Notifications")}
            cuando={texto("you flag something that happened while you weren't looking; urgent items get a label and unread ones a dot.")}
            piezas="FilaNotificacion"
          >
            <ul className="flex max-w-md flex-col gap-0.5">
              {NOTIFICACIONES_DE_MUESTRA.map((n) => (
                <FilaNotificacion key={n.id} item={n} href="#" ahora={AHORA_DE_MUESTRA} onAbrir={() => undefined} onArchivar={() => undefined} />
              ))}
            </ul>
          </Seccion>
          <TituloDeGrupo grupo={GRUPOS[3]} />
          <Seccion
            id="cabecera"
            titulo={texto("Page header")}
            cuando={texto("a page begins: a single h1, one sentence on what it's for and the main action.")}
            no={texto("titles inside a card.")}
            piezas="PageHeader · Breadcrumbs"
          >
            <PageHeader
              title={texto("Customers")}
              description={texto("Who buys from you and how their account is doing.")}
              breadcrumbs={[{ label: texto("Operations") }, { label: texto("Customers") }]}
              actions={<Button variant="accent">{texto("New customer")}</Button>}
            />
            <Breadcrumbs
              items={[{ label: texto("Sales and collections"), href: "#" }, { label: texto("Collections"), href: "#" }, { label: texto("Portfolios") }]}
            />
          </Seccion>
          <Seccion
            id="vistas"
            titulo={texto("Choose a view")}
            cuando={texto("you change what's shown. Each view with its own route: TabLinks. Filtering or viewing the same thing another way (2 to 5): SegmentedControl. Parts of an object without their own route: Tabs.")}
            no={texto("more than 5 short combinable filters: that's a selector.")}
            piezas="TabLinks · SegmentedControl · Tabs"
          >
            <TabLinks
              label={texto("Portfolio sections")}
              items={[
                { href: "#vistas", label: texto("Overview") },
                { href: "#vistas-clientes", label: texto("Customers"), count: 12 },
                { href: "#vistas-pagos", label: texto("Payments") },
              ]}
              current="#vistas"
            />
            <SegmentedControl
              label={texto("Example: status")}
              value={segmento}
              onChange={setSegmento}
              options={[
                { value: "", label: texto("All||todas") },
                { value: "open", label: texto("Open||abiertas") },
                { value: "escalated", label: texto("Escalated||escaladas") },
                { value: "closed", label: texto("Closed||cerradas") },
              ]}
            />
            <Tabs
              items={[
                { id: "identidad", label: texto("Identity") },
                { id: "cerebro", label: texto("Brain") },
                { id: "avanzado", label: texto("Advanced") },
              ]}
              value={pestana}
              onValueChange={setPestana}
            />
          </Seccion>
          <Seccion
            id="menu-de-fila"
            titulo={texto("Row menu")}
            cuando="una fila tiene varias acciones: van con nombre, y la destructiva al final y confirmada."
            no={texto("the page's main action.")}
            piezas="MenuDeFila"
          >
            <div className="flex items-center justify-between gap-4 rounded-lg border border-border-soft bg-surface px-4 py-3">
              <span className="text-sm text-headline">Ana Prueba</span>
              <MenuDeFila etiqueta={texto("Actions for Ana Prueba")}>
                <DropdownMenuItem icon={<Pencil />}>{texto("Edit")}</DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem icon={<Trash2 />} tone="danger">
                  {texto("Delete")}
                </DropdownMenuItem>
              </MenuDeFila>
            </div>
          </Seccion>
          <Seccion
            id="paginacion"
            titulo={texto("Pagination||paginacion")}
            cuando={texto("a list doesn't fit on one page: how many there are, singular or plural, and which page you're on.")}
            piezas="Pagination"
          >
            <Pagination page={1} hasMore total={42} label={texto("customers")} singular={texto("customer")} makeHref={(n) => `#paginacion-${n}`} />
            <Pagination page={1} hasMore={false} total={1} label={texto("customers")} singular={texto("customer")} makeHref={(n) => `#paginacion-${n}`} />
          </Seccion>
          <Seccion
            id="capas"
            titulo={texto("Menus, panels and dialogs")}
            cuando={texto("more room is needed without leaving the page: a menu, a side panel for editing, a dialog for a short task.")}
            no={texto("a whole page: that's a route.")}
            piezas="DropdownMenu · Popover · Sheet · Dialog"
          >
            <div className="flex flex-wrap gap-2">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="icon" aria-label={texto("Row actions")}>
                    <MoreHorizontal className="h-4 w-4" aria-hidden />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent>
                  <DropdownMenuLabel>{texto("Customer")}</DropdownMenuLabel>
                  <DropdownMenuItem icon={<Pencil />}>{texto("Edit")}</DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem icon={<Trash2 />} tone="danger">
                    {texto("Delete")}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline">{texto("Filters")}</Button>
                </PopoverTrigger>
                <PopoverContent label={texto("Filters")}>
                  <p className="text-sm text-body">{texto("Interactive content: filters, long help.")}</p>
                </PopoverContent>
              </Popover>
              <Sheet>
                <SheetTrigger asChild>
                  <Button variant="outline">{texto("Open side panel")}</Button>
                </SheetTrigger>
                <SheetContent
                  title={texto("Customer details||detalle")}
                  description={texto("Without leaving the list.")}
                  footer={<Button>{texto("Save changes")}</Button>}
                >
                  <p className="text-sm text-body">{texto("Customer details.")}</p>
                </SheetContent>
              </Sheet>
              <Dialog>
                <DialogTrigger asChild>
                  <Button variant="outline">{texto("Open dialog")}</Button>
                </DialogTrigger>
                <DialogContent title={texto("Change plan")} description={texto("The change applies on the next charge.")}>
                  <p className="text-sm text-body">{texto("Dialog content.")}</p>
                </DialogContent>
              </Dialog>
            </div>
          </Seccion>
          <TituloDeGrupo grupo={GRUPOS[4]} />
          <Seccion
            id="primer-uso"
            titulo={texto("First-run wizard")}
            cuando={texto("someone opens the panel for the first time: nine steps along the agent's path, one-click cards and the phone with the preview.")}
            piezas="SPEC-41 · Marca"
          >
            <div className="flex flex-col gap-6">
              <div className="flex flex-wrap items-center gap-8">
                <Marca pieza="horizontal" className="h-16 w-auto" />
                <Marca pieza="horizontal-simple" className="h-9 w-auto" />
              </div>
              <AvisoDeOnboarding recorrido={{ estado: "omitido", paso: 3, total_pasos: 9, aplica: true, abrir: false, avisar: true }} />
              <div className="grid gap-3 sm:grid-cols-2">
                {[
                  { id: "ventas", titulo: texto("I sell products"), ayuda: texto("Answers questions, quotes and takes the order.") },
                  { id: "agenda", titulo: texto("I book appointments"), ayuda: texto("Offers time slots and books the appointment.") },
                ].map((t) => (
                  <TarjetaElegible
                    key={t.id}
                    nombre="cat-tipo"
                    valor={t.id}
                    elegida={tipoNegocio === t.id}
                    onElegir={setTipoNegocio}
                    titulo={t.titulo}
                    ayuda={t.ayuda}
                  />
                ))}
              </div>
              <SelectorDeHorario valor={horario} onCambiar={setHorario} />
            </div>
          </Seccion>
          <Seccion
            id="creacion-de-agentes"
            titulo={texto("Agent creation wizard")}
            cuando={texto("an agent is created: one step per screen, “Step X of N” and a summary before creating.")}
            piezas="SPEC-39"
          >
            <div className="flex max-w-2xl flex-col gap-4 rounded-lg border border-border-soft bg-surface p-5">
              <div className="flex flex-col gap-2">
                <p className="text-sm text-text-soft">{textoDeAvance(1, 7)}</p>
                <Progress value={2} max={7} label={texto("Assistant progress")} valueText={textoDeAvance(1, 7)} size="sm" />
              </div>
              <h3 className="text-lg font-semibold text-headline">{texto("How long do you want its replies to be?")}</h3>
              <RadioGroup
                label={texto("Reply length")}
                name="cat-asistente-largo"
                value={largo}
                onValueChange={setLargo}
                options={[
                  { value: "cortas", label: texto("Short"), description: texto("Direct, made for phones.") },
                  { value: "normal", label: texto("Normal||normales"), description: texto("What's usual for your business.") },
                  { value: "detalladas", label: texto("Detailed"), description: texto("Explains in more detail.") },
                ]}
              />
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
                <dt className="text-text-soft">{texto("Type")}</dt>
                <dd className="text-headline">{texto("Sales")}</dd>
                <dt className="text-text-soft">{texto("Replies")}</dt>
                <dd className="text-headline">{texto("Normal||normales")}</dd>
                <dt className="text-text-soft">{texto("Name")}</dt>
                <dd className="text-headline">{texto("Sales")}</dd>
              </dl>
              <AvisoDeRequisitos
                requisitos={REQUISITOS_EJEMPLO}
                titulo={texto("You can publish, but your agent won't fully work until you set up:")}
              />
              <div className="flex gap-3">
                <Button variant="outline">{texto("Back||atras")}</Button>
                <Button variant="accent">{texto("Create my agent")}</Button>
              </div>
            </div>
          </Seccion>
          <Seccion
            id="recorrido-del-agente"
            titulo={texto("Agent path")}
            cuando={texto("an agent is created or edited (welcome, New agent, Edit): same steps, one question per screen and the phone with the preview.")}
            no={texto("single-screen forms or paths that don't set up an agent (for that, Stepper or Progress).")}
            piezas="SPEC-47 · BarraDePasos · VistaPreviaWhatsApp · HojaDeVistaPrevia · RecorridoDelAgente · lib/vista-previa"
          >
            <div className="flex flex-col gap-6">
              <div className="flex min-w-0 flex-col gap-6">
                <BarraDePasos
                  etiqueta={texto("Sample steps")}
                  modo="libre"
                  actual={pasoDemo}
                  onIr={setPasoDemo}
                  pasos={[
                    { id: "identidad", titulo: texto("Identity") },
                    { id: "voz", titulo: texto("How it talks"), marca: "cambios" },
                    { id: "reglas", titulo: texto("Business hours and rules"), corto: texto("Business hours") },
                    { id: "habilidades", titulo: texto("Skills") },
                    { id: "datos-cliente", titulo: texto("Customer details") },
                    { id: "flujo", titulo: texto("Service flow"), corto: texto("Flow"), marca: "revisar" },
                    { id: "datos", titulo: texto("Knowledge and data"), corto: texto("Knowledge") },
                    { id: "probar", titulo: texto("Try it") },
                    { id: "publicar", titulo: texto("Publish") },
                  ]}
                />
                <Checkbox
                  id="cat-agenda-activa"
                  label={texto("“Book appointments” superpower active")}
                  checked={agendaActiva}
                  onCheckedChange={(v) => setAgendaActiva(v === true)}
                />
              </div>
              <VistaPreviaWhatsApp
                className="w-full max-w-[21rem]"
                negocio="Estudio Lumen"
                agente="Sofía"
                subtitulo={texto("Sofía · Friendly")}
                mensajes={conversacionDeHabilidad({
                  id: "agendar",
                  titulo: texto("Book appointments"),
                  activa: agendaActiva,
                  frases: [texto("Do you have appointments on Saturday?")],
                })}
              />
            </div>
          </Seccion>
          <TituloDeGrupo grupo={GRUPOS[5]} />
          <Seccion
            id="ruta-estaciones"
            titulo={texto("Path of stops")}
            cuando={texto("the welcome flow or New agent moves through its 5 stops: the logo's V, with the brand gradient, and “done” on previous ones, the current one with aria-current and the number on those that follow; on a phone, dots with the current one elongated.")}
            no={texto("Customize or free-form paths (for that, the segmented form).")}
            piezas="SPEC-49 · HU-UX-26 · BarraDePasos forma=estaciones · VDeLaMarca · lib/ruta-de-lanzamiento"
          >
            <DemoRutaDeEstaciones />
          </Seccion>
          <Seccion
            id="ruta-opciones"
            titulo={texto("Option with icon and Recommended")}
            cuando={texto("a stop arrives preselected with the recommended option: cards with an icon tile, the “Recommended” label as text, the note on the option that can't be chosen and “Use the recommended” when there are changes.")}
            no={texto("the “recommended” level in Customer data: that one has its own icon.")}
            piezas="SPEC-49 · TarjetaElegible baldosa/etiqueta/razon/nota · GrupoDeOpciones unica · BarraRecomendado · cambiosFrenteARecomendado"
          >
            <DemoOpcionesRecomendadas />
          </Seccion>
          <Seccion
            id="ruta-nombre"
            titulo={texto("Suggested name")}
            cuando={texto("the agent arrives with a name (“Laura” in the welcome flow, the first of its type in New agent) and the owner can change it or tap a suggestion. You can't move forward without a name.")}
            piezas="SPEC-49 · NombreSugerido · FichaUnica inicial · ideasDeNombre · errorDelNombre"
          >
            <DemoNombreSugerido />
          </Seccion>
          <Seccion
            id="ruta-chat"
            titulo={texto("Simulated chat per stop")}
            cuando={texto("the owner wants to test at every stop: test messages by stop and type, “typing…” and a fixed reply, with no model or network. No figures at stops 1 to 3; from 4 on, only what's been loaded.")}
            no={texto("the real test at stop 5: that one talks to the agent (`ChatDelCelular`).")}
            piezas="SPEC-49 · ChatDeVistaPrevia · sugerenciasPorEstacion · respuestaDePrueba · rotuloDePruebas"
          >
            <DemoChatSimulado />
          </Seccion>
          <Seccion
            id="ruta-preguntas"
            titulo={texto("One question at a time")}
            cuando={texto("a stop on the path asks several things: only one open, with “Question n of m”, a 24 px title, help and “Continue” (“Done” on the last one); answered ones on one line with the favicon and “Change”; pending ones with their number. On continue or change, focus moves to the open one's title.")}
            no={texto("Customize or single-question forms.")}
            piezas="HU-UX-26 · PreguntaDelRecorrido · ListaDePreguntas · textoDeFaltan · FaviconDeLaMarca"
          >
            <DemoListaDePreguntas />
          </Seccion>
          <Seccion
            id="ruta-avanzadas"
            titulo={texto("Advanced options")}
            cuando={texto("at the end of a stop, the technical stuff that doesn't go in the questions: a collapsible on the same page with a line saying what's inside.")}
            no={texto("a stop without technical options (it's skipped) or a separate sheet.")}
            piezas="HU-UX-26 · OpcionesAvanzadas (details)"
          >
            <DemoOpcionesAvanzadas />
          </Seccion>
          <Seccion
            id="ruta-celular"
            titulo={texto("Phone with channels")}
            cuando={texto("the path shows its agent: the stop's simulated chat on a phone over the background of the 8 channels, on the right and the same width at all 5 stops. The one-line notice floats above the text box and closes with its × or when you tap a phrase.")}
            no={texto("Customize (uses the 21 rem phone).")}
            piezas="HU-UX-26 · CelularDeVistaPrevia · ChatDeVistaPrevia enCelular · LEYENDA_DEL_CELULAR"
          >
            <DemoCelular />
          </Seccion>
          <Seccion
            id="ruta-burbuja"
            titulo={texto("“Test the chat” bubble")}
            cuando={texto("the screen is narrower than 1280 px: the bubble stays fixed at the bottom right and opens the phone in a side panel (focus trapped, Escape, tap outside and focus returned to the bubble). With a dot when the phone has a notice.")}
            no={texto("1280 px or more (the phone is already in its column).")}
            piezas="HU-UX-26 · BurbujaDePrueba · Sheet"
          >
            <DemoBurbuja />
          </Seccion>
          <Seccion
            id="ruta-ultima-prueba"
            titulo={texto("Last test on the phone")}
            cuando={texto("stop 5 asks for “Give it one last test”: the phone really talks to the agent (the draft in New agent, the test connection in the welcome flow), with phrases to tap, a box that types and the notice “Type here to test {nombre}”, which closes on typing, on tapping a phrase or with the ×.")}
            no={texto("stops 1 to 4 (their chat is simulated: “Phone with channels”).")}
            piezas="HU-UX-31 · ChatDelCelular · useChatDePrueba · CelularDeVistaPrevia pantalla · avisoDeLaPrueba"
          >
            <DemoUltimaPrueba />
          </Seccion>
          <Seccion
            id="ruta-nivel-ia"
            titulo={texto("AI level at stop 5")}
            cuando={texto("“Advanced options” in Review and publish: the level it replies with, its approximate cost, what the plan includes and “Change” (a link to the agent's page in New agent, text in the welcome flow).")}
            no={texto("changing the level along the path: that's `NivelDeIa`, on the agent's page.")}
            piezas="HU-UX-31 · LineaDelNivelDeIa · lib/nivel-ia"
          >
            <DemoNivelDeIa />
          </Seccion>
          <Seccion
            id="ruta-cascaron"
            titulo={texto("Path in route layout")}
            cuando={texto("a screen on the path: eyebrow “Step N of 5”, a 32 px title from md up, subheading, the status (“2 questions left”) and “what's next” beside the main action, and the phone on the right in a column of clamp(560px, 47vw, 760px) from 1280 px, with the form centered up to 960 px. Below that, the bubble.")}
            piezas="SPEC-49 · HU-UX-26 · RecorridoDelAgente disposicion=ruta celular estado · text-sh-ruta"
            apilada
          >
            <DemoRecorridoEnRuta />
          </Seccion>
        </main>
      </div>
    </TemaEnCelular.Provider>
  );
}
