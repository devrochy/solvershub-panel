import { notFound, redirect } from "next/navigation";

import { AccionesCron } from "@/app/(app)/platform/crons/_components/acciones-cron";
import { CRON_RUN_STATUS, CRON_STATUS, StatusBadge } from "@/components/domain/status-badge";
import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { DetailPage } from "@/components/templates/detail-page";
import { Badge } from "@/components/ui/badge";
import { DataTable, type Column } from "@/components/ui/data-table";
import { KpiTile } from "@/components/ui/kpi-tile";
import { Pagination } from "@/components/ui/pagination";
import { apiFetch, getBusinessTimezone } from "@/lib/api/server";
import type { Cron, CronEjecucion, CronEjecucionesPage, Me, NegocioDeCron } from "@/lib/api/types";
import { formatDateTime } from "@/lib/format";
import {
  DISPARADOR_LABEL,
  SIN_EXITOS,
  atraso,
  describirCron,
  distanciaRelativa,
  formatDuracion,
  motivoDeOmision,
  puedeOperarCrons,
} from "@/lib/crons";
import { t } from "@/lib/i18n";

export const metadata = { title: "Cron" };

const ESTADOS_DE_EJECUCION = ["success", "failed", "running", "skipped"];
const DISPARADORES = ["scheduled", "manual"];

type Filtros = { page?: string; status?: string; trigger?: string };

function enlace(name: string, sp: Filtros, page: number): string {
  const qs = new URLSearchParams();
  if (sp.status) qs.set("status", sp.status);
  if (sp.trigger) qs.set("trigger", sp.trigger);
  qs.set("page", String(page));
  return `/platform/crons/${encodeURIComponent(name)}?${qs.toString()}`;
}

/** Plataforma → Crons → un cron: su estado, el horario, las acciones y el historial de ejecuciones (ADR-0183). */
export default async function CronDetallePage({
  params,
  searchParams,
}: {
  params: Promise<{ name: string }>;
  searchParams: Promise<Filtros>;
}) {
  const { name } = await params;
  const sp = await searchParams;
  const qs = new URLSearchParams();
  const pagina = Math.min(1000, Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1));
  qs.set("page", String(pagina));
  if (sp.status && ESTADOS_DE_EJECUCION.includes(sp.status)) qs.set("status", sp.status);
  if (sp.trigger && DISPARADORES.includes(sp.trigger)) qs.set("trigger", sp.trigger);

  const ruta = `/admin/platform/crons/${encodeURIComponent(name)}`;
  const [me, res, ejecuciones, zona] = await Promise.all([
    apiFetch<Me>("/admin/me"),
    apiFetch<Cron>(ruta),
    apiFetch<CronEjecucionesPage>(`${ruta}/runs?${qs.toString()}`),
    getBusinessTimezone(),
  ]);
  // PLT-04: sin permiso no hay página de error; un cron que no existe es 404.
  if (!me.ok || !puedeOperarCrons(me.data) || (!res.ok && res.status === 403)) redirect("/dashboard");
  if (!res.ok) {
    if (res.status === 404) notFound();
    return <ErrorDeCarga titulo={t("We couldn't load the cron")} detalle={res.error} />;
  }
  const tarde = atraso(res.data);
  const c = res.data;
  // Vista por negocio (ADR-0200): solo tiene sentido en los crons de ámbito `negocio`.
  const negocios = c.ambito === "negocio" ? await apiFetch<NegocioDeCron[]>(`${ruta}/negocios`) : null;
  const { items, page, has_more, total } = ejecuciones.ok
    ? ejecuciones.data
    : { items: [] as CronEjecucion[], page: 1, has_more: false, total: 0 };

  const columns: Column<CronEjecucion>[] = [
    { key: "inicio", header: t("Home"), cell: (r) => <span className="tabular-nums">{formatDateTime(r.started_at, zona)}</span> },
    { key: "estado", header: t("Result"), cell: (r) => <StatusBadge value={r.status} map={CRON_RUN_STATUS} /> },
    { key: "disparo", header: t("Trigger"), cell: (r) => DISPARADOR_LABEL[r.trigger] },
    {
      key: "duracion",
      header: t("Duration"),
      align: "right",
      cell: (r) => <span className="tabular-nums">{formatDuracion(r.duration_ms)}</span>,
    },
    {
      key: "detalle",
      header: t("Details||detalle"),
      cell: (r) =>
        r.status === "failed" ? (
          // PLT-10: la falla en palabras; la clase de la excepción, en el detalle técnico.
          <span className="flex flex-col gap-0.5">
            <span className="text-body">{r.detail?.trim() || t("Failed with no message: check the worker logs.")}</span>
            {r.error_class && (
              <details className="text-xs text-text-soft">
                <summary className="cursor-pointer">{t("View technical detail")}</summary>
                <span className="font-mono">{r.error_class}</span>
              </details>
            )}
          </span>
        ) : r.status === "skipped" ? (
          motivoDeOmision(r.detail)
        ) : (
          "—"
        ),
    },
  ];

  const columnasNegocio: Column<NegocioDeCron>[] = [
    {
      key: "negocio",
      header: t("Business"),
      cell: (n) => <span className="font-medium text-headline">{n.tenant_name || n.tenant_id}</span>,
    },
    {
      key: "estado",
      header: t("Status"),
      cell: (n) => <Badge variant={n.habilitada ? "success" : "neutral"}>{n.habilitada ? t("On") : t("Off")}</Badge>,
    },
    {
      key: "hora",
      header: t("Local time"),
      cell: (n) => (n.hora_local !== null ? `${String(n.hora_local).padStart(2, "0")}:00` : t("The system's")),
    },
    {
      key: "ultima",
      header: t("Last"),
      cell: (n) =>
        n.last_run_at ? (
          <span className="flex flex-col">
            <span className="tabular-nums">{formatDateTime(n.last_run_at, zona)}</span>
            <span className="text-xs text-text-soft">{n.last_resumen ?? (n.last_status === "failed" ? t("Failed") : "—")}</span>
          </span>
        ) : (
          <span className="text-text-soft">{t("No runs")}</span>
        ),
    },
    {
      key: "fallos",
      header: t("Failures in 24 h"),
      align: "right",
      cell: (n) => (
        <span className={n.fallos_24h > 0 ? "tabular-nums text-status-danger-fg" : "tabular-nums text-text-soft"}>
          {n.fallos_24h}
        </span>
      ),
    },
  ];

  return (
    <DetailPage
      header={{
        title: c.label,
        description: c.description || c.name,
        actions: <AccionesCron cron={c} />,
      }}
      summary={
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <KpiTile label={t("Status")} value={<StatusBadge value={c.estado} map={CRON_STATUS} />} hint={c.module} />
          <KpiTile
            label={t("Business hours")}
            value={<span className="block text-base leading-snug">{describirCron(c.schedule, c.interval_s, zona)}</span>}
            hint={c.overridden ? t("Rescheduled. The one in the code: {describirCron}", { describirCron: describirCron(c.default_schedule, c.interval_s, zona) }) : (c.schedule ?? undefined)}
          />
          <KpiTile
            label={t("Next run")}
            value={c.paused ? t("Paused||en-pausa") : tarde ? t("Late {tarde}", { tarde }) : distanciaRelativa(c.next_run_at)}
            tone={tarde ? "danger" : "default"}
            hint={
              tarde
                ? t("It should have run on {dateTime}: check that the scheduler is running.", { dateTime: formatDateTime(c.next_run_at, zona) })
                : c.next_run_at
                  ? formatDateTime(c.next_run_at, zona)
                  : undefined
            }
          />
          <KpiTile
            label={t("Last 24 h")}
            value={c.runs_24h}
            tone={c.failures_24h > 0 ? "danger" : "default"}
            hint={c.failures_24h > 0 ? t("{failures_24h} failed", { failures_24h: c.failures_24h }) : t("No failures")}
          />
        </div>
      }
    >
      {(c.critical || c.sensitive) && (
        <p
          role="note"
          className="flex flex-wrap items-center gap-2 rounded-md border border-status-warning-border bg-status-warning-bg p-4 text-sm text-status-warning-fg"
        >
          {c.critical && <Badge variant="warning">{t("Critical")}</Badge>}
          {c.critical ? c.sensitive ? t("It can't be paused: the platform depends on it. This cron charges or writes to customers: changing it or running it manually has real effects.") : t("It can't be paused: the platform depends on it.") : c.sensitive ? t("This cron charges or writes to customers: changing it or running it manually has real effects.") : ""}
        </p>
      )}
      {negocios?.ok && negocios.data.length > 0 && (
        <section aria-labelledby="por-negocio" className="flex flex-col gap-3">
          <h2 id="por-negocio" className="text-sh-block font-display text-headline">
            {t("By business")}
          </h2>
          <DataTable
            columns={columnasNegocio}
            rows={negocios.data}
            getRowKey={(n) => n.tenant_id}
            emptyTitle={t("No business has it configured")}
            emptyDescription={t("Businesses that turned it on, off or already ran it appear here.")}
            caption={t("{label} settings by business", { label: c.label })}
          />
        </section>
      )}
      <section aria-labelledby="historial" className="flex flex-col gap-3">
        <h2 id="historial" className="text-sh-block font-display text-headline">
          {t("Run history")}
        </h2>
        {!c.record_success && (
          <p role="note" className="text-sm text-body">
            {SIN_EXITOS()}
          </p>
        )}
        <DataTable
          columns={columns}
          rows={items}
          getRowKey={(r) => r.id}
          emptyTitle={c.record_success ? t("No runs yet") : t("No failures or manual runs")}
          emptyDescription={
            c.record_success
              ? t("When the cron runs, each run will be logged here for 30 days.")
              : t("This cron doesn't keep successful runs.")
          }
          error={ejecuciones.ok ? null : t("Couldn't load the history: {error}", { error: ejecuciones.error })}
          caption={t("{label} runs", { label: c.label })}
          serverPaginated
        />
        {ejecuciones.ok && (
          <Pagination page={page} hasMore={has_more} total={total} label={t("runs")} singular={t("run")} makeHref={(p) => enlace(c.name, sp, p)} />
        )}
      </section>
    </DetailPage>
  );
}
