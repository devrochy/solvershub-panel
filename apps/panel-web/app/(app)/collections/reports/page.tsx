import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { TablaResponsiva } from "@/components/domain/tabla-responsiva";
import { ListPage } from "@/components/templates/list-page";
import { type Column } from "@/components/ui/data-table";
import { KpiTile } from "@/components/ui/kpi-tile";
import { apiFetch } from "@/lib/api/server";
import { formatCop, formatDate, formatNumber } from "@/lib/format";
import { t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Reports") };
}

type ReportRow = {
  cartera: string;
  clientes: number;
  prestamos: number;
  saldo: number;
  vencidas: number;
  cobrado: number;
  caja: number;
  gastos: number;
};

type Liquidation = {
  cartera: string;
  fecha: string;
  periodo: string;
  cobrado: number;
  gastos: number;
  comision: number;
};

type Reports = { filas: ReportRow[]; liquidaciones: Liquidation[] };

export default async function ReportesPage() {
  const res = await apiFetch<Reports>("/pack/cobranza/reports");
  const header = { title: t("Reports"), description: t("Totals by portfolio and latest settlements."), helpSection: "cobranza" };
  if (!res.ok) {
    return (
      <ListPage header={header}>
        <ErrorDeCarga titulo={t("Couldn't load the reports")} detalle={res.error} />
      </ListPage>
    );
  }
  const { filas, liquidaciones } = res.data;
  const total = (pick: (f: ReportRow) => number) => filas.reduce((acc, f) => acc + pick(f), 0);
  const vencidas = total((f) => f.vencidas);

  const portfolioColumns: Column<ReportRow>[] = [
    { key: "cartera", header: t("Portfolio"), cell: (r) => <span className="font-medium text-headline">{r.cartera}</span> },
    { key: "clientes", header: t("Customers"), align: "right", cell: (r) => formatNumber(r.clientes) },
    { key: "prestamos", header: t("Loans||prestamos"), align: "right", className: "max-xl:hidden", cell: (r) => formatNumber(r.prestamos) },
    { key: "saldo", header: t("Balance"), align: "right", cell: (r) => formatCop(r.saldo) },
    { key: "vencidas", header: t("Overdue installments"), align: "right", cell: (r) => formatNumber(r.vencidas) },
    { key: "cobrado", header: t("Collected"), align: "right", cell: (r) => formatCop(r.cobrado) },
    { key: "caja", header: t("Cash register"), align: "right", cell: (r) => formatCop(r.caja) },
    { key: "gastos", header: t("Expenses"), align: "right", cell: (r) => formatCop(r.gastos) },
  ];

  const liquidationColumns: Column<Liquidation>[] = [
    { key: "fecha", header: t("Date"), cell: (l) => formatDate(l.fecha) },
    { key: "cartera", header: t("Portfolio"), cell: (l) => <span className="font-medium text-headline">{l.cartera}</span> },
    { key: "periodo", header: t("Period||periodo"), cell: (l) => <span className="text-body">{l.periodo}</span> },
    { key: "cobrado", header: t("Collected"), align: "right", cell: (l) => formatCop(l.cobrado) },
    { key: "gastos", header: t("Expenses"), align: "right", cell: (l) => formatCop(l.gastos) },
    { key: "comision", header: t("Commission"), align: "right", cell: (l) => formatCop(l.comision) },
  ];

  return (
    <ListPage header={header}>
      <div className="grid gap-4 md:grid-cols-3">
        <KpiTile label={t("Portfolio balance")} value={formatCop(total((f) => f.saldo))} size="hero" />
        <KpiTile
          label={t("Overdue installments")}
          value={formatNumber(vencidas)}
          tone={vencidas > 0 ? "danger" : "default"}
          size="hero"
        />
        <KpiTile label={t("Collected")} value={formatCop(total((f) => f.cobrado))} size="hero" />
      </div>
      <p className="text-sm text-body">
        {t("{number} customers · Total cash: {cop} · Expenses: {cop2}", { number: formatNumber(total((f) => f.clientes)), cop: formatCop(total((f) => f.caja)), cop2: formatCop(total((f) => f.gastos)) })}
      </p>

      <section aria-labelledby="por-cartera" className="flex flex-col gap-3">
        <h2 id="por-cartera" className="font-display text-sh-block text-headline">
          {t("By portfolio")}
        </h2>
        <TablaResponsiva
          etiqueta={t("By portfolio")}
          columns={portfolioColumns}
          rows={filas}
          getRowKey={(r) => r.cartera}
          emptyTitle={t("No portfolios")}
          emptyDescription={t("Create a portfolio to see its totals.")}
          filaCelular={(r) => ({
            titulo: r.cartera,
            detalle: t("{number} overdue installments · Collected {cop}", { number: formatNumber(r.vencidas), cop: formatCop(r.cobrado) }),
            fin: formatCop(r.saldo),
          })}
        />
      </section>

      <section aria-labelledby="liquidaciones" className="flex flex-col gap-3">
        <h2 id="liquidaciones" className="font-display text-sh-block text-headline">
          {t("Recent settlements")}
        </h2>
        <TablaResponsiva
          etiqueta={t("Recent settlements")}
          columns={liquidationColumns}
          rows={liquidaciones}
          getRowKey={(l, i) => `${l.fecha}-${l.cartera}-${i}`}
          emptyTitle={t("No settlements")}
          emptyDescription={t("Cash settlements will appear here.")}
          filaCelular={(l) => ({
            titulo: l.cartera,
            detalle: `${l.periodo} · ${formatDate(l.fecha)}`,
            fin: formatCop(l.cobrado),
          })}
        />
      </section>
    </ListPage>
  );
}
