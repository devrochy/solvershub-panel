import { pct as signoPct } from "@/lib/i18n";
import { SinDatos } from "@/app/(app)/agents/_components/sin-datos";
import { BarChart } from "@/components/dataviz";
import { TablaResponsiva } from "@/components/domain/tabla-responsiva";
import { Badge } from "@/components/ui/badge";
import type { Column } from "@/components/ui/data-table";
import { KpiTile } from "@/components/ui/kpi-tile";
import type {
  AgentConversationPage,
  AgentCustomerPage,
  AgentRecordPage,
  AgentTaskPage,
  AgentUsage,
} from "@/lib/api/types";
import {
  consistencia,
  estadoDeConversacion,
  estadoDeTarea,
  nombreDeEtapa,
  motivoDeTarea,
  nombreDeProcedimiento,
  respuestas,
  tipoDeRegistro,
} from "@/lib/agentes";
import { creditos } from "@/lib/consumo";
import { ZONA_POR_DEFECTO } from "@/lib/fechas";
import { formatDateTime, formatNumber, formatUsd } from "@/lib/format";
import { canalLabel } from "@/lib/labels";
import { tiempoRelativo } from "@/lib/notificaciones/tipos";
import { localeTag, t } from "@/lib/i18n";

type ConversationRow = AgentConversationPage["items"][number];
type TaskRow = AgentTaskPage["items"][number];
type RecordRow = AgentRecordPage["items"][number];
type CustomerRow = AgentCustomerPage["items"][number];

function Titulo({ children }: { children: string }) {
  return <h2 className="font-display text-sh-block text-headline">{children}</h2>;
}

function EstadoDeConversacion({ status }: { status: string | null }) {
  const estado = estadoDeConversacion(status);
  return estado ? <Badge variant={estado.tono}>{estado.label}</Badge> : null;
}

function EstadoDeTarea({ fila }: { fila: TaskRow }) {
  const tono = fila.open ? "info" : fila.status === "completed" ? "success" : "warning";
  return <Badge variant={tono}>{estadoDeTarea(fila.status)}</Badge>;
}

const conexionDe = (r: { connection_label: string | null; channel?: string | null }) => r.connection_label ?? canalLabel(r.channel ?? null);

/**
 * Conversaciones que atendió (AGT-06): la fila abre la conversación. Los dólares solo para el master
 * (`verCosto`); la versión del agente vive en el detalle de la conversación.
 */
export function ConversacionesDelAgente({ page, nombre, verCosto, timezone = ZONA_POR_DEFECTO }: { page: AgentConversationPage; nombre: string; verCosto: boolean; timezone?: string }) {
  if (page.total === 0) return <SinDatos que={t("conversations")} nombre={nombre} />;
  const columns: Column<ConversationRow>[] = [
    {
      key: "cliente",
      header: t("Customer"),
      cell: (r) => (
        <span className="flex flex-col">
          <span className="font-medium text-headline">{r.customer_name ?? t("Unnamed customer")}</span>
          <span className="text-xs text-text-soft">{conexionDe(r)}</span>
        </span>
      ),
    },
    { key: "respuestas", header: t("Replies"), align: "right", cell: (r) => <span className="tabular-nums">{formatNumber(r.turns)}</span> },
    { key: "costo", header: t("Cost"), align: "right", cell: (r) => <span className="tabular-nums">{formatUsd(r.cost_usd ?? 0, 4)}</span> },
    { key: "estado", header: t("Status"), cell: (r) => <EstadoDeConversacion status={r.status} /> },
    { key: "ultimo", header: t("Last message"), cell: (r) => <span title={formatDateTime(r.last_turn_at, timezone)}>{tiempoRelativo(r.last_turn_at)}</span> },
  ];
  const conCosto = verCosto && page.items.some((r) => r.cost_usd !== null);
  return (
    <TablaResponsiva
      etiqueta={t("Conversations it handled")}
      columns={conCosto ? columns : columns.filter((c) => c.key !== "costo")}
      rows={page.items}
      getRowKey={(r) => r.conversation_id}
      getRowHref={(r) => `/conversations/${r.conversation_id}`}
      getRowLabel={(r) => t("Open the conversation with {customer_name}", { customer_name: r.customer_name ?? t("the customer") })}
      caption={t("Conversations it handled")}
      serverPaginated
      filaCelular={(r) => ({
        titulo: r.customer_name ?? t("Unnamed customer"),
        detalle: `${conexionDe(r)} · ${tiempoRelativo(r.last_turn_at)} · ${respuestas(r.turns)}`,
        fin: <EstadoDeConversacion status={r.status} />,
        href: `/conversations/${r.conversation_id}`,
      })}
    />
  );
}

/** Tareas (AGT-06, AGT-07): la etapa en palabras y, si falló o pasó a una persona, por qué. */
export function TareasDelAgente({ page, nombre, timezone = ZONA_POR_DEFECTO }: { page: AgentTaskPage; nombre: string; timezone?: string }) {
  if (page.total === 0) return <SinDatos que={t("tasks")} nombre={nombre} />;
  const enlace = (r: TaskRow) => (r.conversation_id ? `/conversations/${r.conversation_id}` : undefined);
  const columns: Column<TaskRow>[] = [
    {
      key: "proc",
      header: t("Task"),
      cell: (r) => (
        <span className="flex flex-col">
          <span className="font-medium text-headline">{nombreDeProcedimiento(r.procedure_id)}</span>
          {r.open && <span className="text-xs text-text-soft">{t("Currently at: {nombreDeEtapa}", { nombreDeEtapa: nombreDeEtapa(r.stage) })}</span>}
        </span>
      ),
    },
    {
      key: "estado",
      header: t("Status"),
      cell: (r) => (
        <span className="flex flex-col items-start gap-1">
          <EstadoDeTarea fila={r} />
          {r.status_reason && <span className="max-w-xs text-xs text-text-soft">{motivoDeTarea(r.status_reason)}</span>}
        </span>
      ),
    },
    { key: "inicio", header: t("Started"), cell: (r) => <span title={formatDateTime(r.created_at, timezone)}>{tiempoRelativo(r.created_at)}</span> },
    {
      key: "cambio",
      header: t("Last change"),
      cell: (r) => <span title={formatDateTime(r.completed_at ?? r.updated_at, timezone)}>{tiempoRelativo(r.completed_at ?? r.updated_at)}</span>,
    },
  ];
  // La fila abre la conversación de la tarea; sin conversación (una tarea interna), no abre nada.
  const conEnlace = page.items.every((r) => r.conversation_id);
  return (
    <TablaResponsiva
      etiqueta={t("Agent tasks")}
      columns={columns}
      rows={page.items}
      getRowKey={(r) => r.id}
      {...(conEnlace
        ? {
            getRowHref: (r: TaskRow) => `/conversations/${r.conversation_id}`,
            getRowLabel: (r: TaskRow) => t("Open the “{nombreDeProcedimiento}” conversation", { nombreDeProcedimiento: nombreDeProcedimiento(r.procedure_id) }),
          }
        : {})}
      caption={t("Agent tasks")}
      serverPaginated
      filaCelular={(r) => ({
        titulo: nombreDeProcedimiento(r.procedure_id),
        detalle: (r.status_reason && motivoDeTarea(r.status_reason)) ?? (r.open ? t("Currently at: {nombreDeEtapa}", { nombreDeEtapa: nombreDeEtapa(r.stage) }) : tiempoRelativo(r.completed_at ?? r.updated_at)),
        fin: <EstadoDeTarea fila={r} />,
        href: enlace(r),
      })}
    />
  );
}

/** Pedidos, citas, leads y promesas que creó; la fila abre la conversación donde lo creó. */
export function RegistrosDelAgente({ records, nombre, timezone = ZONA_POR_DEFECTO }: { records: AgentRecordPage; nombre: string; timezone?: string }) {
  if (records.total === 0) return <SinDatos que={t("records")} nombre={nombre} />;
  const columns: Column<RecordRow>[] = [
    { key: "tipo", header: t("Type"), cell: (r) => <Badge variant="neutral">{tipoDeRegistro(r.kind)}</Badge> },
    { key: "ref", header: t("What it created"), cell: (r) => <span className="font-medium text-headline">{r.label ?? tipoDeRegistro(r.kind)}</span> },
    { key: "conexion", header: t("Connection"), cell: (r) => r.connection_label ?? "—" },
    { key: "fecha", header: t("When"), cell: (r) => <span title={formatDateTime(r.created_at, timezone)}>{tiempoRelativo(r.created_at)}</span> },
  ];
  const conEnlace = records.items.every((r) => r.conversation_id);
  return (
    <section className="flex flex-col gap-3">
      <Titulo>{t("Orders, appointments, leads, and promises it created")}</Titulo>
      <TablaResponsiva
        etiqueta={t("Records it created")}
        columns={columns}
        rows={records.items}
        getRowKey={(r) => r.id}
        {...(conEnlace
          ? {
              getRowHref: (r: RecordRow) => `/conversations/${r.conversation_id}`,
              getRowLabel: (r: RecordRow) => t("Open the conversation where it created {label}", { label: r.label ?? tipoDeRegistro(r.kind) }),
            }
          : {})}
        caption={t("Records it created")}
        serverPaginated
        filaCelular={(r) => ({
          titulo: r.label ?? tipoDeRegistro(r.kind),
          detalle: `${tipoDeRegistro(r.kind)} · ${tiempoRelativo(r.created_at)}`,
          href: r.conversation_id ? `/conversations/${r.conversation_id}` : undefined,
        })}
      />
    </section>
  );
}

/** Clientes que atendió. */
export function ClientesDelAgente({ customers, nombre, timezone = ZONA_POR_DEFECTO }: { customers: AgentCustomerPage; nombre: string; timezone?: string }) {
  if (customers.total === 0) return <SinDatos que={t("customers")} nombre={nombre} />;
  const columns: Column<CustomerRow>[] = [
    { key: "nombre", header: t("Customer"), cell: (r) => <span className="font-medium text-headline">{r.name ?? t("Unnamed customer")}</span> },
    { key: "canal", header: t("Channel"), cell: (r) => canalLabel(r.channel) },
    { key: "convs", header: t("Conversations"), align: "right", cell: (r) => <span className="tabular-nums">{formatNumber(r.conversations)}</span> },
    { key: "ultimo", header: t("Last message"), cell: (r) => <span title={formatDateTime(r.last_turn_at, timezone)}>{tiempoRelativo(r.last_turn_at)}</span> },
  ];
  return (
    <TablaResponsiva
      etiqueta={t("{number} customers served", { number: formatNumber(customers.total) })}
      columns={columns}
      rows={customers.items}
      getRowKey={(r) => r.customer_id}
      caption={t("{number} customers served", { number: formatNumber(customers.total) })}
      serverPaginated
      filaCelular={(r) => ({
        titulo: r.name ?? t("Unnamed customer"),
        detalle: `${canalLabel(r.channel)} · ${tiempoRelativo(r.last_turn_at)}`,
        fin: formatNumber(r.conversations),
      })}
    />
  );
}

/**
 * Consumo del agente (AGT-03): respuestas por día y por conexión, en créditos del plan. Tokens y
 * dólares son de proveedor: solo los ve el master.
 */
export function ConsumoDelAgente({
  usage,
  nombre,
  creditosDelMes,
  verCosto,
}: {
  usage: AgentUsage;
  nombre: string;
  creditosDelMes: number | null;
  verCosto: boolean;
}) {
  const { actual, delta } = consistencia(usage.consistency.measurements);
  const porDia = usage.by_day.map((d) => ({ x: d.day, values: { respuestas: d.turns } }));
  const conexionColumns: Column<AgentUsage["by_connection"][number]>[] = [
    { key: "conexion", header: t("Connection"), cell: (r) => r.connection_label ?? t("Before having specialists") },
    { key: "respuestas", header: t("Replies"), align: "right", cell: (r) => <span className="tabular-nums">{formatNumber(r.turns)}</span> },
    { key: "tokens", header: "Tokens", align: "right", cell: (r) => <span className="tabular-nums">{formatNumber(r.input_tokens + r.output_tokens)}</span> },
    { key: "costo", header: t("Cost"), align: "right", cell: (r) => <span className="tabular-nums">{formatUsd(r.cost_usd ?? 0, 4)}</span> },
  ];
  const conCosto = verCosto && usage.total.cost_usd !== null;
  return (
    <div className="flex flex-col gap-6">
      <div className={`grid gap-4 sm:grid-cols-2 ${verCosto ? "lg:grid-cols-4" : "lg:grid-cols-3"}`}>
        <KpiTile label={t("Replies in the period")} value={formatNumber(usage.total.turns)} />
        <KpiTile
          label={t("Credits this month")}
          value={creditosDelMes === null ? "—" : creditos(creditosDelMes)}
          hint={creditosDelMes === null ? t("Your plan doesn't meter credits.") : t("Of your plan's monthly credit.")}
        />
        {verCosto && (
          <KpiTile
            label={t("Provider cost")}
            value={conCosto ? formatUsd(usage.total.cost_usd ?? 0, 2) : "—"}
            hint={t("{number} tokens · only you can see this", { number: formatNumber(usage.total.input_tokens + usage.total.output_tokens) })}
            tone="accent"
          />
        )}
        <KpiTile
          label={t("Replies the same in tests")}
          value={actual === null ? "—" : `${actual.toLocaleString(localeTag())}${signoPct()}`}
          hint={
            actual === null
              ? t("Appears once your assistant's replies are tested before publishing.")
              : delta === null
                ? t("For your whole assistant, not just this agent.")
                : t("{value}{abs} points vs. the previous test · for your whole assistant", { value: delta > 0 ? "+" : delta < 0 ? "−" : "", abs: Math.abs(delta).toLocaleString(localeTag()) })
          }
        />
      </div>
      {usage.incluye_sin_atribuir && (
        <p className="text-sh-caption text-text-soft">
          {t("Includes what the assistant handled before it had specialists: back then, General handled everything.")}
        </p>
      )}
      {usage.total.turns === 0 ? (
        <SinDatos que={t("usage")} nombre={nombre} />
      ) : (
        <>
          <section className="flex flex-col gap-3">
            <Titulo>{t("Replies per day")}</Titulo>
            <BarChart title={t("Replies per day")} series={[{ key: "respuestas", label: t("Replies") }]} data={porDia} height={220} />
          </section>
          <section className="flex flex-col gap-3">
            <Titulo>{t("By connection")}</Titulo>
            <TablaResponsiva
              etiqueta={t("Replies by connection")}
              columns={verCosto ? (conCosto ? conexionColumns : conexionColumns.filter((c) => c.key !== "costo")) : conexionColumns.filter((c) => c.key === "conexion" || c.key === "respuestas")}
              rows={usage.by_connection}
              getRowKey={(r, i) => `${r.connection_id ?? "sin"}-${i}`}
              caption={t("Replies by connection")}
              filaCelular={(r) => ({
                titulo: r.connection_label ?? t("Before having specialists"),
                fin: respuestas(r.turns),
              })}
            />
          </section>
        </>
      )}
    </div>
  );
}
