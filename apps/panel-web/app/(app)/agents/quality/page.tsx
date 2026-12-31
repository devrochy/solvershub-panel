import Link from "next/link";

import { AgentFilters } from "@/app/(app)/agents/_components/agent-filters";
import { RechazosDelVerificador } from "@/app/(app)/agents/quality/_components/rechazos-del-verificador";
import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { TablaResponsiva } from "@/components/domain/tabla-responsiva";
import { Badge } from "@/components/ui/badge";
import { DataTable, type Column } from "@/components/ui/data-table";
import { KpiTile } from "@/components/ui/kpi-tile";
import { PageHeader } from "@/components/ui/page-header";
import { DIAS_POR_DEFECTO, nombreDeProcedimiento, respuestas } from "@/lib/agentes";
import { apiFetch, getBusinessTimezone } from "@/lib/api/server";
import type {
  ConnectionsConsole,
  Me,
  ReliabilityEvalRuns,
  ReliabilityResponse,
  ReliabilityUsage,
  VerifierRejections,
} from "@/lib/api/types";
import {
  conexionPorInstancia,
  cuenta,
  filtrosDeCalidad,
  modoA2A,
  origenDeCorrida,
  porcentaje,
  puedeMarcar,
  queryDeCalidad,
  rapidez,
  segundos,
  tipoDeRechazo,
  type FiltrosDeCalidad,
} from "@/lib/calidad";
import { formatDateTime, formatNumber, formatUsd } from "@/lib/format";
import { tiempoRelativo } from "@/lib/notificaciones/tipos";
import { t, tr } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Quality") };
}

type Fila<T> = T extends (infer U)[] ? U : never;
type PorAgente = Fila<ReliabilityResponse["operational"]["by_agent"]>;
type Completitud = Fila<ReliabilityResponse["completion"]>;
type FilaDeUso = Fila<ReliabilityUsage["items"]>;
type Corrida = Fila<ReliabilityEvalRuns["items"]>;

function Titulo({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <h2 id={id} className="font-display text-sh-block text-headline">
      {children}
    </h2>
  );
}

function hrefDeCalidad(f: FiltrosDeCalidad, cambios: Partial<FiltrosDeCalidad>): string {
  const qs = new URLSearchParams();
  const dias = cambios.dias ?? f.dias;
  if (dias !== DIAS_POR_DEFECTO) qs.set("dias", String(dias));
  const conexion = "conexion" in cambios ? cambios.conexion : f.conexion;
  if (conexion) qs.set("conexion", conexion);
  return `/agents/quality${qs.size ? `?${qs.toString()}` : ""}`;
}

/**
 * Calidad del asistente (HU-AOS-29, AGT-14): cuánto resuelve sin una persona, qué tan rápido
 * responde, qué corrige el verificador y cuántos recorridos termina, en palabras. Los dólares solo
 * para el master. Bajo la muestra mínima las tasas salen como «—» con su aviso; lo que está vacío se
 * dice en una línea.
 */
export default async function CalidadPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const filtros = filtrosDeCalidad(await searchParams);
  const qs = queryDeCalidad(filtros);
  const [res, rechazosRes, a2aRes, corridasRes, meRes, consolaRes, zona] = await Promise.all([
    apiFetch<ReliabilityResponse>(`/admin/reliability?${qs}`),
    apiFetch<VerifierRejections>(`/admin/reliability/verifier?${qs}&limit=50`),
    apiFetch<ReliabilityUsage>(`/admin/usage?${qs}&group_by=a2a`),
    apiFetch<ReliabilityEvalRuns>(
      `/admin/evals/runs?limit=10${filtros.conexion ? `&connection_id=${filtros.conexion}` : ""}`,
    ),
    apiFetch<Me>("/admin/me"),
    // De qué conexión es cada fila de «Por agente» (sin permiso de Conexiones, va solo el agente).
    apiFetch<ConnectionsConsole>("/admin/connections/console?page=1&page_size=100"),
    getBusinessTimezone(),
  ]);
  const header = (acciones?: React.ReactNode) => (
    <PageHeader title={t("Quality")} description={t("How well your assistant serves customers.")} helpSection="agents" actions={acciones} />
  );
  if (!res.ok) {
    return (
      <div className="flex flex-col gap-6">
        {header()}
        <ErrorDeCarga titulo={t("We couldn't load your assistant's quality")} detalle={res.error} />
      </div>
    );
  }
  const datos = res.data;
  const op = datos.operational;
  const minimo = datos.minimum_sample ?? { turns: 20, tasks: 10 };
  // Las conexiones que conversan; sin pruebas de consistencia, las de la consola.
  const conexiones =
    datos.consistency.length > 0
      ? datos.consistency.map((c) => ({ id: c.connection_id, label: c.connection }))
      : consolaRes.ok
        ? consolaRes.data.items.filter((c) => c.agents.length > 0).map((c) => ({ id: c.id, label: c.label.trim() }))
        : [];
  // Los dólares son de proveedor: solo el master (el dueño ve créditos en Consumo y plan).
  const conCostos = datos.can_see_costs && meRes.ok && meRes.data.role === "master";
  const deInstancia = conexionPorInstancia(consolaRes.ok ? consolaRes.data.items : []);
  const nombreConConexion = (r: PorAgente) => {
    const conexion = r.instance_id ? deInstancia.get(r.instance_id) : undefined;
    return conexion ? `${r.name} · ${conexion}` : r.name;
  };
  const resueltas = op.escalation_rate === null ? null : 1 - op.escalation_rate;

  const agenteColumns: Column<PorAgente>[] = [
    { key: "agente", header: t("Agent and connection"), cell: (r) => <span className="font-medium text-headline">{nombreConConexion(r)}</span> },
    { key: "respuestas", header: t("Replies"), align: "right", cell: (r) => <span className="tabular-nums">{formatNumber(r.turns)}</span> },
    { key: "escala", header: t("Hands off to a person"), align: "right", cell: (r) => <span className="tabular-nums">{porcentaje(r.escalation_rate)}</span> },
    { key: "rapidez", header: t("Speed"), cell: (r) => rapidez(r.p95_ms) },
    { key: "costo", header: t("Cost"), align: "right", cell: (r) => <span className="tabular-nums">{formatUsd(r.cost_usd ?? 0, 4)}</span> },
  ];
  const completitudColumns: Column<Completitud>[] = [
    { key: "proc", header: t("Path"), cell: (r) => nombreDeProcedimiento(r.procedure_id) },
    { key: "terminadas", header: t("Closed||cerrados"), align: "right", cell: (r) => <span className="tabular-nums">{formatNumber(r.finished)}</span> },
    { key: "completadas", header: t("Completed||completos"), align: "right", cell: (r) => <span className="tabular-nums">{formatNumber(r.completed)}</span> },
    { key: "escaladas", header: t("Handed to a person"), align: "right", cell: (r) => <span className="tabular-nums">{formatNumber(r.escalated)}</span> },
    { key: "tasa", header: t("Completion rate"), align: "right", cell: (r) => <span className="tabular-nums">{porcentaje(r.rate)}</span> },
  ];
  const a2aColumns: Column<FilaDeUso>[] = [
    { key: "quien", header: t("Who asks → whom"), cell: (r) => r.name },
    { key: "modo", header: t("Type"), cell: (r) => modoA2A(r.mode) },
    { key: "llamadas", header: t("Times"), align: "right", cell: (r) => <span className="tabular-nums">{formatNumber(r.rows)}</span> },
    { key: "costo", header: t("Cost"), align: "right", cell: (r) => <span className="tabular-nums">{formatUsd(r.cost_usd ?? 0, 4)}</span> },
  ];
  const corridaColumns: Column<Corrida>[] = [
    { key: "cuando", header: t("When"), cell: (r) => (r.started_at ? <span title={formatDateTime(r.started_at, zona)}>{tiempoRelativo(r.started_at)}</span> : "—") },
    { key: "origen", header: t("Why"), cell: (r) => origenDeCorrida(r.origin) },
    { key: "escenarios", header: t("Cases passed"), align: "right", cell: (r) => <span className="tabular-nums">{t("{passed} of {total}", { passed: r.passed, total: r.total })}</span> },
    { key: "pass_k", header: t("Always pass"), align: "right", cell: (r) => <span className="tabular-nums">{porcentaje(r.pass_k_average)}</span> },
  ];

  const hayVerificador = datos.verifier.length > 0;
  const hayRecorridos = datos.completion.length > 0;
  const hayCorridas = corridasRes.ok && corridasRes.data.items.length > 0;
  const vacios = [
    !hayVerificador && t("verifier corrections"),
    !hayRecorridos && t("closed paths"),
    !hayCorridas && t("automated tests"),
  ].filter((v): v is string => Boolean(v));

  return (
    <div className="flex flex-col gap-8">
      {header(
        <AgentFilters
          dias={filtros.dias}
          hrefDias={(dias) => hrefDeCalidad(filtros, { dias })}
          conexion={filtros.conexion}
          connections={conexiones}
          hrefConexion={(conexion) => hrefDeCalidad(filtros, { conexion })}
        />,
      )}

      <section aria-labelledby="operacion" className="flex flex-col gap-3">
        <Titulo id="operacion">{t("How it serves")}</Titulo>
        <div className={`grid gap-4 sm:grid-cols-2 ${conCostos ? "lg:grid-cols-4" : "lg:grid-cols-3"}`}>
          <KpiTile
            label={t("Resolved without a person")}
            value={porcentaje(resueltas)}
            hint={t("{cuenta} to a person, out of {number}", { cuenta: cuenta(op.escalated_conversations, t("conversation was handed off"), t("conversations were handed off")), number: formatNumber(op.conversations) })}
          />
          <KpiTile label={t("Speed")} value={segundos(op.p95_ms)} hint={t("9 out of 10 replies are faster")} />
          <KpiTile label={t("Replies")} value={formatNumber(op.turns)} hint={t("in {cuenta}", { cuenta: cuenta(op.conversations, t("conversation"), "conversaciones") })} />
          {conCostos && (
            <KpiTile
              label={t("Cost per conversation")}
              value={op.cost_per_conversation_usd === null ? "—" : formatUsd(op.cost_per_conversation_usd, 4)}
              hint={op.cost_usd === null ? undefined : t("{usd} in the period · only you can see this", { usd: formatUsd(op.cost_usd, 2) })}
              tone="accent"
            />
          )}
        </div>
        {op.turns < minimo.turns && (
          <p className="text-sh-caption text-text-soft">
            {t("Still too few: percentages appear from {respuestas} in the period.", { respuestas: respuestas(minimo.turns) })}
          </p>
        )}
        {op.without_outcome > 0 && (
          <p className="text-sh-caption text-text-soft">
            {op.without_outcome === 1 ? t("1 reply didn't record how it ended; it doesn't count as handled well.") : t("{number} replies didn't record how they ended; they don't count as handled well.", { number: formatNumber(op.without_outcome) })}
          </p>
        )}
        {op.by_agent.length > 0 && (
          <TablaResponsiva
            etiqueta={t("By agent and connection")}
            columns={conCostos ? agenteColumns : agenteColumns.filter((c) => c.key !== "costo")}
            rows={op.by_agent}
            getRowKey={(r, i) => `${r.instance_id ?? "sin"}-${i}`}
            caption={t("By agent and connection")}
            filaCelular={(r) => ({
              titulo: nombreConConexion(r),
              detalle: `${respuestas(r.turns)} · ${rapidez(r.p95_ms)}`,
              fin: porcentaje(r.escalation_rate),
            })}
          />
        )}
      </section>

      {datos.consistency.length > 0 && (
        <section aria-labelledby="consistencia" className="flex flex-col gap-3">
          <div>
            <Titulo id="consistencia">{t("Tests before publishing")}</Titulo>
            <p className="text-sm text-body">
              {t("Each version is tested before serving customers: how many cases pass all four times. It doesn't depend on the period.")}
            </p>
          </div>
          <ul className="flex flex-col gap-3">
            {datos.consistency.map((c) => (
              <li key={c.connection_id} className="rounded-lg border border-border-soft bg-surface px-4 py-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium text-headline">{c.connection}</span>
                  {c.no_data ? (
                    <Badge variant="neutral">{t("No tests")}</Badge>
                  ) : c.below_threshold.length > 0 ? (
                    <Badge variant="warning">{cuenta(c.below_threshold.length, t("path below target"), t("paths below target"))}</Badge>
                  ) : (
                    <Badge variant="success">{t("As expected")}</Badge>
                  )}
                  <Link href={`/connections/${c.connection_id}/versions`} className="ml-auto text-sm text-link hover:underline">
                    {tr("View versions<0> of {connection}</0>", { connection: c.connection }, [(dentro) => <span className="sr-only">{dentro}</span>])}
                  </Link>
                </div>
                {!c.no_data && (
                  <ul className="mt-2 flex flex-col gap-1 text-sm">
                    {c.procedures
                      .filter((p) => p.pass_k !== null)
                      .map((p) => (
                        <li key={p.procedure_id} className="flex items-center justify-between gap-3">
                          <span className="text-body">{nombreDeProcedimiento(p.procedure_id)}</span>
                          <span className={`tabular-nums ${p.ok === false ? "text-status-warning-fg" : "text-body"}`}>
                            {t("{porcentaje} · expected {porcentaje2}", { porcentaje: porcentaje(p.pass_k), porcentaje2: porcentaje(c.threshold) })}
                          </span>
                        </li>
                      ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {hayVerificador && (
        <section aria-labelledby="verificador" className="flex flex-col gap-3">
          <div>
            <Titulo id="verificador">{t("What the verifier corrected")}</Titulo>
            <p className="text-sm text-body">
              {t("Replies that were stopped for claiming something unsupported. If one was fine, mark it as a false alarm: it stops counting.")}
            </p>
          </div>
          <ul className="flex flex-wrap gap-2">
            {datos.verifier.map((v) => (
              <li key={v.kind} className="rounded-lg border border-border-soft bg-surface px-3 py-2 text-sm">
                <span className="text-headline">{tipoDeRechazo(v.kind)}</span>{" "}
                <span className="tabular-nums text-body">{formatNumber(v.rejections - v.false_positives)}</span>
                {v.false_positives > 0 && (
                  <span className="text-text-soft"> ({cuenta(v.false_positives, t("false alarm"), t("false alarms"))})</span>
                )}
              </li>
            ))}
          </ul>
          {rechazosRes.ok && (
            <RechazosDelVerificador
              rechazos={rechazosRes.data.items}
              puedeMarcar={meRes.ok && puedeMarcar(meRes.data)}
              verConversaciones={datos.can_see_conversations}
            />
          )}
        </section>
      )}

      {hayRecorridos && (
        <section aria-labelledby="completitud" className="flex flex-col gap-3">
          <div>
            <Titulo id="completitud">{t("Paths it finishes")}</Titulo>
            <p className="text-sm text-body">
              {t("Of the paths that closed in the period, how many were completed. The percentage appears from {tasks} closed.", { tasks: minimo.tasks })}
            </p>
          </div>
          <DataTable columns={completitudColumns} rows={datos.completion} getRowKey={(r) => r.procedure_id} caption={t("Paths")} />
        </section>
      )}

      {conCostos && a2aRes.ok && a2aRes.data.items.length > 0 && (
        <section aria-labelledby="a2a" className="flex flex-col gap-3">
          <Titulo id="a2a">{t("Cost between agents")}</Titulo>
          <DataTable columns={a2aColumns} rows={a2aRes.data.items} getRowKey={(r, i) => `${r.key ?? "sin"}-${i}`} caption={t("What agents ask of each other")} />
        </section>
      )}

      {hayCorridas && corridasRes.ok && (
        <section aria-labelledby="corridas" className="flex flex-col gap-3">
          <Titulo id="corridas">{t("Latest automated tests")}</Titulo>
          <DataTable columns={corridaColumns} rows={corridasRes.data.items} getRowKey={(r) => r.id} caption={t("Automated tests")} />
        </section>
      )}

      {vacios.length > 0 && (
        <p className="text-sh-caption text-text-soft">
          {vacios.length === 1 ? t("No {vacios} in this period.", { vacios: vacios[0] }) : t("No {vacios} or {at} in this period.", { vacios: vacios.slice(0, -1).join(", "), at: vacios.at(-1) })}
        </p>
      )}
    </div>
  );
}
