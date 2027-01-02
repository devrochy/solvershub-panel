import { pct as signoPct } from "@/lib/i18n";
import Link from "next/link";

import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { TablaResponsiva } from "@/components/domain/tabla-responsiva";
import { DatosDePruebaDelModulo } from "@/components/domain/datos-de-prueba-modulo";
import { type Column } from "@/components/ui/data-table";
import { KpiTile } from "@/components/ui/kpi-tile";
import { BotonAjustesModulo } from "@/components/domain/boton-ajustes-modulo";
import { PageHeader } from "@/components/ui/page-header";
import { apiFetch, getBusinessTimezone } from "@/lib/api/server";
import type { EstadoDatosDePruebaModulo, Me } from "@/lib/api/types";
import { agruparPromesas, fechaDeHoy, type PromesaDeAgenda } from "@/lib/cobranza/agenda";
import { montoDeResumen } from "@/lib/cobranza/presentacion";
import { formatCop, formatNumber } from "@/lib/format";
import { localeTag, t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Collections") };
}

type Summary = { kpis: { label: string; value: string }[] };
type FilaDeReporte = { cartera: string; clientes: number; saldo: number; vencidas: number; cobrado: number; caja: number };
type CarteraBasica = { id: string; nombre: string; gestor: string | null };

export default async function CobranzaPage() {
  const [summaryRes, datosPruebaRes, meRes, promesasRes, reportesRes, carterasRes, zona] = await Promise.all([
    apiFetch<Summary>("/pack/cobranza/summary"),
    apiFetch<EstadoDatosDePruebaModulo>("/admin/datos-de-prueba/cobranza"),
    apiFetch<Me>("/admin/me"),
    apiFetch<PromesaDeAgenda[]>("/pack/cobranza/promises"),
    apiFetch<{ filas: FilaDeReporte[] }>("/pack/cobranza/reports"),
    apiFetch<CarteraBasica[]>("/pack/cobranza/portfolios"),
    getBusinessTimezone(),
  ]);
  const header = <PageHeader title={t("Collections")} helpSection="cobranza" actions={<BotonAjustesModulo pack="pack_cobranza" modulo={t("Collections")} />} />;
  if (!summaryRes.ok) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        <ErrorDeCarga titulo={t("Couldn't load Collections")} detalle={summaryRes.error} />
      </div>
    );
  }

  // Las etiquetas vienen del backend: son su clave, no un texto de la interfaz.
  const kpi = (etiqueta: string) => summaryRes.data.kpis.find((k) => k.label === etiqueta)?.value;
  const saldo = montoDeResumen(kpi("Saldo en cartera"));
  const mora = montoDeResumen(kpi("Mora"));
  const partes = [
    t("{kpi} portfolios", { kpi: kpi("Carteras") ?? "0" }),
    t("{kpi} customers", { kpi: kpi("Clientes") ?? "0" }),
    t("30-day expenses: {cop}", { cop: formatCop(montoDeResumen(kpi("Gastos (30 días)"))) }),
  ];

  const permisos = meRes.ok ? (meRes.data.permissions ?? {}) : {};
  const destino = (seccion: string, href: string) => (permisos[seccion] ? href : undefined);

  const paraHoy = promesasRes.ok
    ? agruparPromesas(promesasRes.data, fechaDeHoy(zona)).grupos.hoy
    : [];
  const valorDeHoy = paraHoy.reduce((total, p) => total + p.valor_prometido, 0);

  const carteras = carterasRes.ok ? carterasRes.data : [];
  const carteraDe = (nombre: string) => {
    const coinciden = carteras.filter((c) => c.nombre === nombre);
    return coinciden.length === 1 ? coinciden[0] : undefined;
  };
  const filas = reportesRes.ok ? reportesRes.data.filas : [];
  const hrefDe = (fila: FilaDeReporte) => {
    const cartera = carteraDe(fila.cartera);
    return cartera ? `/collections/portfolios/${cartera.id}` : "/collections/portfolios";
  };

  const columns: Column<FilaDeReporte>[] = [
    {
      key: "cartera",
      header: t("Portfolio"),
      cell: (f) => (
        <div className="flex flex-col">
          <span className="font-medium text-headline">{f.cartera}</span>
          <span className="text-xs text-text-soft">{carteraDe(f.cartera)?.gestor ?? t("No collector")}</span>
        </div>
      ),
    },
    { key: "clientes", header: t("Customers"), align: "right", cell: (f) => formatNumber(f.clientes) },
    { key: "saldo", header: t("Balance"), align: "right", cell: (f) => formatCop(f.saldo) },
    { key: "vencidas", header: t("Overdue installments"), align: "right", cell: (f) => formatNumber(f.vencidas) },
    { key: "cobrado", header: t("Collected"), align: "right", cell: (f) => formatCop(f.cobrado) },
    { key: "caja", header: t("Cash register"), align: "right", cell: (f) => formatCop(f.caja) },
  ];

  return (
    <div className="flex flex-col gap-6">
      {header}

      {datosPruebaRes.ok && (
        <DatosDePruebaDelModulo modulo="cobranza" estado={datosPruebaRes.data} />
      )}

      {paraHoy.length > 0 && (
        <Link
          href="/collections/promises"
          className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-md border border-status-warning-border bg-status-warning-bg px-4 py-3 text-sm text-headline transition-colors hover:bg-hover"
        >
          <span>
            <strong className="font-semibold">{paraHoy.length === 1 ? t("1 promise") : t("{length} promises", { length: paraHoy.length })}</strong>{" "}{paraHoy.length === 1 ? t("due today, for {cop}", { cop: formatCop(valorDeHoy) }) : t("due today, for {cop}||vencen", { cop: formatCop(valorDeHoy) })}
          </span>
          <span className="font-medium text-link">{t("View promises ›")}</span>
        </Link>
      )}

      <div className="grid gap-4 md:grid-cols-3">
        <KpiTile
          label={t("Portfolio balance")}
          value={formatCop(saldo)}
          hint={t("{kpi} active loans", { kpi: kpi("Préstamos vigentes") ?? "0" })}
          size="hero"
          href={destino("pack_cobranza:carteras", "/collections/portfolios")}
        />
        <KpiTile
          label={t("Past due||mora")}
          value={formatCop(mora)}
          hint={saldo > 0 ? `${((mora / saldo) * 100).toLocaleString(localeTag(), { maximumFractionDigits: 1 })}${signoPct()} del saldo` : undefined}
          tone={mora > 0 ? "danger" : "default"}
          size="hero"
          href={destino("pack_cobranza:reportes", "/collections/reports")}
        />
        <KpiTile
          label={t("Collected, 7 days")}
          value={formatCop(montoDeResumen(kpi("Cobrado (7 días)")))}
          size="hero"
          href={destino("pack_cobranza:cobros", "/collections/payments")}
        />
      </div>

      <p className="text-sm text-body">{partes.join(" · ")}</p>

      {filas.length > 0 && (
        <section aria-labelledby="por-cartera" className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <h2 id="por-cartera" className="font-display text-sh-block text-headline">
              {t("By portfolio")}
            </h2>
            {destino("pack_cobranza:carteras", "/collections/portfolios") && (
              <Link href="/collections/portfolios" className="text-sm text-link hover:underline">
                {t("View portfolios")}
              </Link>
            )}
          </div>
          <TablaResponsiva
            etiqueta={t("Portfolios")}
            columns={columns}
            rows={filas}
            getRowKey={(f) => f.cartera}
            getRowHref={destino("pack_cobranza:carteras", "/") ? hrefDe : undefined}
            getRowLabel={(f) => t("Open the portfolio {cartera}", { cartera: f.cartera })}
            filaCelular={(f) => ({
              titulo: f.cartera,
              detalle: t("{number} overdue installments", { number: formatNumber(f.vencidas) }),
              fin: formatCop(f.saldo),
              href: destino("pack_cobranza:carteras", hrefDe(f)),
            })}
          />
        </section>
      )}
    </div>
  );
}
