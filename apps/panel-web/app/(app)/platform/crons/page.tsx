import { redirect } from "next/navigation";

import { FiltrosDeCrons } from "@/app/(app)/platform/crons/_components/filtros";
import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { CRON_RUN_STATUS, CRON_STATUS, StatusBadge } from "@/components/domain/status-badge";
import { TablaResponsiva } from "@/components/domain/tabla-responsiva";
import { ListPage } from "@/components/templates/list-page";
import { Badge } from "@/components/ui/badge";
import type { Column } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { apiFetch, getBusinessTimezone } from "@/lib/api/server";
import type { Cron, CronListado, Me } from "@/lib/api/types";
import {
  SIN_EXITOS,
  agruparPorModulo,
  atraso,
  consultaCrons,
  describirCron,
  distanciaRelativa,
  puedeOperarCrons,
  resumenDeCrons,
  resumenDeGrupo,
  type FiltrosCrons,
} from "@/lib/crons";
import { t } from "@/lib/i18n";

export const metadata = { title: "Crons" };


/**
 * Plataforma → Crons (ADR-0183 de agent-core): las tareas periódicas de la plataforma clasificadas por
 * módulo, con su estado, la última y la próxima ejecución. Desde el detalle de cada una se ejecuta,
 * pausa, reanuda y reprograma. Solo el master: un tester actúa como master en otras herramientas, pero
 * no gestiona la plataforma.
 */
export default async function CronsPage({ searchParams }: { searchParams: Promise<FiltrosCrons & { vista?: string }> }) {
  const sp = await searchParams;
  const [me, lista, zona] = await Promise.all([
    apiFetch<Me>("/admin/me"),
    apiFetch<CronListado>(`/admin/platform/crons${consultaCrons(sp)}`),
    getBusinessTimezone(),
  ]);
  // PLT-04: quien no puede operar crons no ve una página de error.
  if (!me.ok || !puedeOperarCrons(me.data) || (!lista.ok && lista.status === 403)) redirect("/dashboard");
  const header = { title: "Crons", helpSection: "crons" };
  if (!lista.ok) {
    return (
      <ListPage header={header}>
        <ErrorDeCarga titulo={t("We couldn't load the crons")} detalle={lista.error} />
      </ListPage>
    );
  }

  const ahora = new Date();
  const todos = lista.data.items;
  const visibles = sp.vista === "atrasados" ? todos.filter((c) => atraso(c, ahora) !== null) : todos;
  const grupos = agruparPorModulo(visibles, lista.data.modules);
  const activos = todos.filter((c) => !c.paused && c.next_run_at);
  // Si todos los que deberían correr están atrasados, el que no corre es el planificador.
  const planificadorDetenido = activos.length > 0 && activos.every((c) => atraso(c, ahora) !== null);
  const hrefDe = (c: Cron) => `/platform/crons/${encodeURIComponent(c.name)}`;

  const columns: Column<Cron>[] = [
    {
      key: "cron",
      header: "Cron",
      cell: (c) => (
        <div className="flex min-w-0 flex-col">
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-medium text-headline">{c.label}</span>
            {c.critical && <Badge variant="warning">{t("Critical")}</Badge>}
            {c.sensitive && <Badge variant="info">{t("Reaches customers")}</Badge>}
          </span>
          <span className="font-mono text-xs text-text-soft">{c.name}</span>
        </div>
      ),
    },
    { key: "estado", header: t("Status"), cell: (c) => <span className="whitespace-nowrap"><StatusBadge value={c.estado} map={CRON_STATUS} /></span> },
    {
      key: "horario",
      header: t("Business hours"),
      cell: (c) => (
        <div className="flex flex-col">
          <span className="text-body">{describirCron(c.schedule, c.interval_s, zona)}</span>
          {c.overridden && (
            <span className="text-xs text-status-warning-fg">{t("Rescheduled · the one in code: {describirCron}", { describirCron: describirCron(c.default_schedule, c.interval_s, zona) })}</span>
          )}
        </div>
      ),
    },
    {
      key: "ultima",
      header: t("Last"),
      cell: (c) =>
        c.last_run ? (
          <div className="flex flex-col items-start gap-1">
            <StatusBadge value={c.last_run.status} map={CRON_RUN_STATUS} />
            <span className="text-xs text-text-soft">{distanciaRelativa(c.last_run.started_at, ahora)}</span>
          </div>
        ) : (
          <span className="text-text-soft" title={c.record_success ? undefined : SIN_EXITOS()}>
            {c.record_success ? t("Never") : t("No history")}
          </span>
        ),
    },
    {
      key: "proxima",
      header: t("Next||proxima"),
      cell: (c) => <Proxima cron={c} ahora={ahora} />,
    },
    {
      key: "fallos",
      header: <span className="whitespace-nowrap">{t("Failures in 24 h")}</span>,
      align: "right",
      cell: (c) => (
        <span className={c.failures_24h > 0 ? "tabular-nums text-status-danger-fg" : "tabular-nums text-text-soft"}>{c.failures_24h}</span>
      ),
    },
  ];

  return (
    <ListPage header={header} filters={<FiltrosDeCrons sp={sp} />}>
      <p className="text-sm text-body">{resumenDeCrons(todos, ahora)}</p>
      {planificadorDetenido && (
        <p role="status" className="rounded-md border border-status-danger-border bg-status-danger-bg px-4 py-3 text-sm text-status-danger-fg">
          {t("No cron is running on time: the scheduler seems to have been stopped for {atraso}. Check that the periodic task service (beat) is running.", { atraso: atraso(activos[0], ahora) })}
        </p>
      )}
      {grupos.length === 0 && (
        <EmptyState title={t("No cron matches")} description={t("Try another search or “All”.")} />
      )}
      {grupos.map((g, i) => {
        const { conFallo, pausados } = resumenDeGrupo(g.crons);
        const id = `modulo-${i}`;
        return (
          <section key={g.module} aria-labelledby={id} className="flex flex-col gap-3">
            <div className="flex flex-wrap items-baseline gap-3">
              <h2 id={id} className="text-sh-block font-display text-headline">
                {g.module}
              </h2>
              <span className="text-sm text-text-soft">
                {g.crons.length === 1 ? conFallo > 0 ? pausados > 0 ? t("{length} cron · {conFallo} failed · {pausados} paused", { length: g.crons.length, conFallo, pausados }) : t("{length} cron · {conFallo} failed", { length: g.crons.length, conFallo }) : pausados > 0 ? t("{length} cron · {pausados} paused", { length: g.crons.length, pausados }) : `${g.crons.length} cron` : conFallo > 0 ? pausados > 0 ? t("{length} crons · {conFallo} failed · {pausados} paused", { length: g.crons.length, conFallo, pausados }) : t("{length} crons · {conFallo} failed", { length: g.crons.length, conFallo }) : pausados > 0 ? t("{length} crons · {pausados} paused", { length: g.crons.length, pausados }) : `${g.crons.length} crons`}
              </span>
            </div>
            <TablaResponsiva
              etiqueta={t("{module} crons", { module: g.module })}
              caption={t("{module} crons", { module: g.module })}
              columns={columns}
              rows={g.crons}
              getRowKey={(c) => c.name}
              getRowHref={hrefDe}
              getRowLabel={(c) => t("Open {label}", { label: c.label })}
              filaCelular={(c) => ({
                titulo: c.label,
                detalle: atraso(c, ahora) ? t("Late {atraso}", { atraso: atraso(c, ahora) }) : describirCron(c.schedule, c.interval_s, zona),
                fin: <StatusBadge value={c.estado} map={CRON_STATUS} />,
                href: hrefDe(c),
              })}
            />
          </section>
        );
      })}
    </ListPage>
  );
}

/** Próxima ejecución: en pausa, atrasada (PLT-10) o «en 3 h». */
function Proxima({ cron, ahora }: { cron: Cron; ahora: Date }) {
  if (cron.paused) return <span className="text-text-soft">{t("Paused||en-pausa")}</span>;
  const tarde = atraso(cron, ahora);
  if (tarde) return <Badge variant="danger" className="whitespace-nowrap">{t("Late {tarde}", { tarde })}</Badge>;
  return <span className="tabular-nums">{distanciaRelativa(cron.next_run_at, ahora)}</span>;
}
