import { pct as signoPct } from "@/lib/i18n";
import Link from "next/link";
import { redirect } from "next/navigation";

import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { MetaCosts } from "@/components/domain/meta-costs";
import { TablaResponsiva } from "@/components/domain/tabla-responsiva";
import { Badge } from "@/components/ui/badge";
import type { Column } from "@/components/ui/data-table";
import { PageHeader } from "@/components/ui/page-header";
import { KpiTile } from "@/components/ui/kpi-tile";
import { apiFetch } from "@/lib/api/server";
import type { CostsResponse, Me } from "@/lib/api/types";
import { enlaceSaludMeta } from "@/lib/conexion-ficha";
import { categoriaDeMeta, cuandoFueCosto, paisDeMeta } from "@/lib/costos";
import { formatLatency, formatNumber, formatUsd } from "@/lib/format";
import { localeTag, t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Technical costs") };
}

type ModelRow = CostsResponse["by_model"][number];
type ConversationRow = CostsResponse["by_conversation"][number];
type AgentRow = CostsResponse["by_agent"][number];
type MetaRow = NonNullable<CostsResponse["meta"]>["by_category_country"][number];

const pct = (n: number) => `${n.toLocaleString(localeTag(), { maximumFractionDigits: 1 })}${signoPct()}`;

/**
 * Plataforma › Costos técnicos (rediseño B de Consumo y plan, CYP-07 a 10): lo que el negocio activo
 * cuesta en dólares (IA por agente y por modelo, WhatsApp por categoría). Es del equipo de SolversHub:
 * el dueño ve su consumo en créditos en Consumo y plan, y quien no es master vuelve allí.
 */
export default async function CostsPage() {
  const me = await apiFetch<Me>("/admin/me");
  if (!me.ok || me.data.role !== "master") redirect("/plan");

  const [res, metaRes] = await Promise.all([
    apiFetch<CostsResponse>("/admin/costs"),
    apiFetch<{ connections: { id: string; label: string | null; channel: string; business_id: string | null }[] }>(
      "/admin/costs/meta/credits",
    ),
  ]);
  const header = (
    <PageHeader
      title={t("Technical costs")}
      description={me.data.tenant?.name ? t("What “{name}” costs in dollars: AI and WhatsApp, over the last 30 days.", { name: me.data.tenant.name }) : t("What the active business costs in dollars: AI and WhatsApp, over the last 30 days.")}
      helpSection="costs"
    />
  );
  if (!res.ok) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        <ErrorDeCarga titulo={t("We couldn't load the costs")} detalle={res.error} />
      </div>
    );
  }
  const d = res.data;
  const metaConnections = metaRes.ok ? metaRes.data.connections : [];

  const agentColumns: Column<AgentRow>[] = [
    {
      key: "agente",
      header: t("Agent"),
      cell: (row) => (row.agent_name ? <span className="text-headline">{row.agent_name}</span> : <span className="text-text-soft">{t("No agent")}</span>),
    },
    { key: "turnos", header: t("Replies"), align: "right", cell: (row) => <span className="text-body">{formatNumber(row.turns)}</span> },
    { key: "entrada", header: t("Input tokens"), align: "right", cell: (row) => <span className="text-body">{formatNumber(row.tokens_in)}</span> },
    {
      key: "cache",
      header: t("From cache"),
      align: "right",
      cell: (row) =>
        row.cached_pct === null ? (
          <span className="text-text-soft" title={t("No usage measured since October 27, 2026")}>—</span>
        ) : (
          <span className="text-body">{pct(row.cached_pct)}</span>
        ),
    },
    { key: "costo", header: t("Cost"), align: "right", cell: (row) => <span className="font-medium text-headline">{formatUsd(row.cost, 2)}</span> },
  ];

  const modelColumns: Column<ModelRow>[] = [
    { key: "modelo", header: t("Model"), cell: (row) => <span className="font-mono text-xs">{row.model}</span> },
    { key: "llamadas", header: t("Calls"), align: "right", cell: (row) => <span className="text-body">{formatNumber(row.calls)}</span> },
    { key: "entrada", header: t("Input tokens"), align: "right", cell: (row) => <span className="text-body">{formatNumber(row.tokens_in)}</span> },
    { key: "salida", header: t("Output tokens"), align: "right", cell: (row) => <span className="text-body">{formatNumber(row.tokens_out)}</span> },
    { key: "latencia", header: t("Average latency"), align: "right", cell: (row) => <span className="text-body">{formatLatency(row.avg_latency)}</span> },
    { key: "costo", header: t("Cost"), align: "right", cell: (row) => <span className="font-medium text-headline">{formatUsd(row.cost, 2)}</span> },
  ];

  // CYP-09: cada conversación cara abre su chat; el id queda en el enlace, no a la vista.
  const conversationColumns: Column<ConversationRow>[] = [
    { key: "cuando", header: t("Conversation"), cell: (row) => <span className="text-headline">{cuandoFueCosto(row.last)}</span> },
    { key: "turnos", header: t("Replies"), align: "right", cell: (row) => <span className="text-body">{formatNumber(row.turns)}</span> },
    { key: "costo", header: t("Cost"), align: "right", cell: (row) => <span className="font-medium text-headline">{formatUsd(row.cost, 2)}</span> },
  ];

  // CYP-10: categorías de Meta en español y el país con su nombre.
  const metaColumns: Column<MetaRow>[] = [
    { key: "categoria", header: t("Category"), cell: (r) => <span className="text-headline">{categoriaDeMeta(r.category)}</span> },
    { key: "pais", header: t("Country"), cell: (r) => <span className="text-body">{paisDeMeta(r.country)}</span> },
    { key: "volumen", header: t("Messages"), align: "right", cell: (r) => <span className="text-body">{formatNumber(r.volume)}</span> },
    { key: "costo", header: t("Cost"), align: "right", cell: (r) => <span className="font-medium text-headline">{formatUsd(r.cost, 2)}</span> },
  ];
  const hrefChat = (row: ConversationRow) => `/conversations?c=${encodeURIComponent(row.conversation_id)}`;

  return (
    <div className="flex flex-col gap-6">
      {header}

      <div className="grid gap-4 sm:grid-cols-3">
        <KpiTile label={t("Last 30 days")} value={formatUsd(d.month, 2)} hint={t("Business AI")} />
        <KpiTile label={t("Today")} value={formatUsd(d.today, 2)} />
        <KpiTile label={t("Replies")} value={formatNumber(d.total_turns)} hint={d.total_turns > 0 ? t("{usd} each", { usd: formatUsd(d.month / d.total_turns, 4) }) : undefined} />
      </div>

      <section className="flex flex-col gap-3" aria-labelledby="por-agente">
        <h2 id="por-agente" className="font-display text-lg font-semibold text-headline">
          {t("By agent")}
        </h2>
        <TablaResponsiva
          etiqueta={t("Cost by agent")}
          columns={agentColumns}
          rows={d.by_agent}
          getRowKey={(row) => row.agent_id ?? "sin-agente"}
          emptyTitle={t("No usage by agent")}
          filaCelular={(row) => ({
            titulo: row.agent_name ?? t("No agent"),
            detalle: row.cached_pct === null ? t("{number} replies", { number: formatNumber(row.turns) }) : t("{number} replies · {pct} from cache", { number: formatNumber(row.turns), pct: pct(row.cached_pct) }),
            fin: formatUsd(row.cost, 2),
          })}
        />
        <p className="text-xs text-text-soft">{t("“From cache” is the part of the input the provider charged less for because it had already seen it. Measured since October 27, 2026.")}</p>
      </section>

      <section className="flex flex-col gap-3" aria-labelledby="conversaciones-caras">
        <h2 id="conversaciones-caras" className="font-display text-lg font-semibold text-headline">
          {t("Most expensive conversations")}
        </h2>
        <TablaResponsiva
          etiqueta={t("Most expensive conversations")}
          columns={conversationColumns}
          rows={d.by_conversation}
          getRowKey={(row) => row.conversation_id}
          getRowHref={hrefChat}
          getRowLabel={(row) => t("Open the conversation ({cuandoFueCosto})", { cuandoFueCosto: cuandoFueCosto(row.last).toLowerCase() })}
          emptyTitle={t("No conversations with cost")}
          filaCelular={(row) => ({ titulo: cuandoFueCosto(row.last), detalle: t("{number} replies", { number: formatNumber(row.turns) }), fin: formatUsd(row.cost, 2), href: hrefChat(row) })}
        />
      </section>

      {d.meta && (
        <section className="flex flex-col gap-3" aria-labelledby="whatsapp">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 id="whatsapp" className="font-display text-lg font-semibold text-headline">
              WhatsApp (Meta)
            </h2>
            <Link href={enlaceSaludMeta(metaConnections.map((c) => c.id))} className="text-sm text-link hover:underline">
              {t("Meta health")}
            </Link>
          </div>
          <TablaResponsiva
            etiqueta={t("WhatsApp cost by category")}
            columns={metaColumns}
            rows={d.meta.by_category_country}
            getRowKey={(r, i) => `${r.category}-${r.country}-${i}`}
            emptyTitle={t("No Meta usage")}
            filaCelular={(r) => ({ titulo: categoriaDeMeta(r.category), detalle: t("{number} messages · {paisDeMeta}", { number: formatNumber(r.volume), paisDeMeta: paisDeMeta(r.country) }), fin: formatUsd(r.cost, 2) })}
          />
          <p className="text-xs text-text-soft">
            {d.meta.service_allowance_hypothesis ? t("Since October 1, 2026, Meta charges for service messages and utility templates within the 24-hour window. There may be an unconfirmed free allowance of service messages: the volume may be higher than what was charged.") : t("Since October 1, 2026, Meta charges for service messages and utility templates within the 24-hour window.")}
          </p>
        </section>
      )}

      <details className="group rounded-lg border border-border-soft bg-surface">
        <summary className="cursor-pointer list-none px-4 py-3 text-sm font-medium text-headline focus-visible:outline-2 focus-visible:outline-focus">
          {t("Technical detail: models, numbers and comparison with Meta")}
        </summary>
        <div className="flex flex-col gap-6 border-t border-border-soft p-4">
          <section className="flex flex-col gap-3" aria-labelledby="por-modelo">
            <h3 id="por-modelo" className="text-sm font-medium text-headline">
              {t("By model")}
            </h3>
            <TablaResponsiva
              etiqueta={t("Cost by model")}
              columns={modelColumns}
              rows={d.by_model}
              getRowKey={(row) => row.model}
              emptyTitle={t("No usage recorded")}
              filaCelular={(row) => ({ titulo: row.model, detalle: t("{number} calls · {latency}", { number: formatNumber(row.calls), latency: formatLatency(row.avg_latency) }), fin: formatUsd(row.cost, 2) })}
            />
          </section>
          {d.meta && d.meta.by_phone.length > 0 && (
            <section className="flex flex-col gap-3" aria-labelledby="por-numero">
              <h3 id="por-numero" className="text-sm font-medium text-headline">
                {t("WhatsApp by number")}
              </h3>
              <TablaResponsiva
                etiqueta={t("WhatsApp cost by number")}
                columns={[
                  { key: "numero", header: t("Number"), cell: (r) => <span className="tabular-nums text-headline">{r.phone_number}</span> },
                  { key: "volumen", header: t("Messages"), align: "right", cell: (r) => <span className="text-body">{formatNumber(r.volume)}</span> },
                  { key: "costo", header: t("Cost"), align: "right", cell: (r) => formatUsd(r.cost, 2) },
                ]}
                rows={d.meta.by_phone}
                getRowKey={(r, i) => `${r.phone_number}-${i}`}
                emptyTitle={t("No usage by number")}
                filaCelular={(r) => ({ titulo: r.phone_number, detalle: t("{number} messages", { number: formatNumber(r.volume) }), fin: formatUsd(r.cost, 2) })}
              />
            </section>
          )}
          {d.meta && d.meta.discrepancy.length > 0 && (
            <section className="flex flex-col gap-3" aria-labelledby="comparacion">
              <h3 id="comparacion" className="text-sm font-medium text-headline">
                {t("What the webhook reported vs. what Meta charged (messages)")}
              </h3>
              <TablaResponsiva
                etiqueta={t("Comparison with Meta")}
                columns={[
                  { key: "categoria", header: t("Category"), cell: (r) => categoriaDeMeta(r.category) },
                  { key: "webhook", header: "Webhook", align: "right", cell: (r) => <span className="text-body">{formatNumber(r.webhook_count)}</span> },
                  { key: "meta", header: "Meta", align: "right", cell: (r) => <span className="text-body">{formatNumber(r.pricing_volume)}</span> },
                  {
                    key: "diff",
                    header: t("Difference"),
                    align: "right",
                    cell: (r) => (r.diff === 0 ? <Badge variant="neutral">{t("Same")}</Badge> : <Badge variant="danger">{r.diff > 0 ? `+${formatNumber(r.diff)}` : formatNumber(r.diff)}</Badge>),
                  },
                ]}
                rows={d.meta.discrepancy}
                getRowKey={(r) => r.category}
                emptyTitle={t("No data to compare")}
                filaCelular={(r) => ({ titulo: categoriaDeMeta(r.category), detalle: `Webhook ${formatNumber(r.webhook_count)} · Meta ${formatNumber(r.pricing_volume)}`, fin: r.diff === 0 ? t("Same") : formatNumber(r.diff) })}
              />
            </section>
          )}
        </div>
      </details>

      <MetaCosts connections={metaConnections} />
    </div>
  );
}
