import { notFound } from "next/navigation";

import { SeccionPlegada } from "@/components/domain/cobranza/seccion-plegada";
import { TablaResponsiva } from "@/components/domain/tabla-responsiva";
import { StatusBadge } from "@/components/domain/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { type Column } from "@/components/ui/data-table";
import { getBusinessTimezone } from "@/lib/api/server";
import { puedeEscribirCobranza } from "@/lib/cobranza/permisos";
import { INYECCION_STATUS, fechaHoraDeApi } from "@/lib/cobranza/presentacion";
import { formatCop, formatDate } from "@/lib/format";
import { CashDayActions, InjectionDialog, LiquidationDialog } from "../../_components/cash-actions";
import { ExpenseFormDialog, ExpenseRowActions } from "../../_components/expense-approve";
import { cargarCartera, type PortfolioDetail } from "../../_lib/cartera";
import { t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Portfolio cash register") };
}

export default async function CarteraCajaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [res, zona, puedeEditar] = await Promise.all([cargarCartera(id), getBusinessTimezone(), puedeEscribirCobranza("carteras")]);
  if (!res.ok) {
    if (res.status === 404) notFound();
    return null; // el layout ya muestra el error
  }
  const c = res.data;
  // Lo que falta aprobar va primero.
  const gastos = [...c.gastos].sort((a, b) => Number(a.aprobado) - Number(b.aprobado));

  const liquidationColumns: Column<PortfolioDetail["liquidaciones"][number]>[] = [
    { key: "fecha", header: t("Date"), cell: (l) => formatDate(l.fecha) },
    { key: "periodo", header: t("Period||periodo"), cell: (l) => <span className="text-body">{l.periodo}</span> },
    { key: "cobrado", header: t("Collected"), align: "right", cell: (l) => formatCop(l.cobrado) },
    { key: "gastos", header: t("Expenses"), align: "right", cell: (l) => formatCop(l.gastos) },
    { key: "comision", header: t("Commission"), align: "right", cell: (l) => formatCop(l.comision) },
  ];

  const injectionColumns: Column<PortfolioDetail["inyecciones"][number]>[] = [
    { key: "fecha", header: t("Date"), cell: (i) => <span className="text-body">{formatDate(i.fecha)}</span> },
    { key: "valor", header: t("Value"), align: "right", cell: (i) => formatCop(i.valor) },
    { key: "comentario", header: t("Comment"), cell: (i) => <span className="text-body">{i.comentario || "—"}</span> },
    { key: "estado", header: t("Status"), cell: (i) => <StatusBadge value={i.estado} map={INYECCION_STATUS} /> },
  ];

  const expenseColumns: Column<PortfolioDetail["gastos"][number]>[] = [
    { key: "fecha", header: t("Date"), cell: (g) => <span className="text-body">{formatDate(g.fecha)}</span> },
    { key: "descripcion", header: t("Description"), cell: (g) => <span className="font-medium text-headline">{g.descripcion}</span> },
    { key: "valor", header: t("Value"), align: "right", cell: (g) => formatCop(g.valor) },
    {
      key: "aprobado",
      header: t("Status"),
      cell: (g) => <Badge variant={g.aprobado ? "success" : "warning"}>{g.aprobado ? t("Approved") : t("To approve")}</Badge>,
    },
    ...(puedeEditar
      ? ([
          {
            key: "acciones",
            header: <span className="sr-only">{t("Actions")}</span>,
            align: "right",
            cell: (g) => <ExpenseRowActions expense={g} portfolioId={c.id} />,
          },
        ] satisfies Column<PortfolioDetail["gastos"][number]>[])
      : []),
  ];

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-3 pt-5">
          <div>
            <p className="text-sh-label font-normal text-body">{t("Current cash balance")}</p>
            <p className="font-display text-sh-hero tabular-nums text-headline">{formatCop(c.caja.saldo_actual)}</p>
            <p className="text-xs text-text-soft">
              {c.caja.actualizado ? t("Opening {cop} · updated {fechaHoraDeApi}", { cop: formatCop(c.caja.saldo_inicial), fechaHoraDeApi: fechaHoraDeApi(c.caja.actualizado, zona) }) : t("Opening {cop}", { cop: formatCop(c.caja.saldo_inicial) })}
            </p>
          </div>
          {puedeEditar && (
            <div className="flex flex-wrap items-center gap-2">
              <CashDayActions portfolioId={c.id} />
              <InjectionDialog portfolioId={c.id} />
              <LiquidationDialog portfolioId={c.id} />
            </div>
          )}
        </CardContent>
      </Card>

      <section aria-labelledby="gastos" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="gastos" className="font-display text-sh-block text-headline">
            {t("Expenses")}
          </h2>
          {puedeEditar && (
            <ExpenseFormDialog
              portfolioId={c.id}
              trigger={<Button variant="outline">{t("Record expense")}</Button>}
            />
          )}
        </div>
        <TablaResponsiva
          etiqueta={t("Expenses")}
          columns={expenseColumns}
          rows={gastos}
          getRowKey={(g) => g.id}
          emptyTitle={t("No expenses")}
          emptyDescription={t("Expenses reported by collectors will appear here.")}
          filaCelular={(g) => ({
            titulo: g.descripcion,
            detalle: g.aprobado ? t("{date} · {cop} · Approved", { date: formatDate(g.fecha), cop: formatCop(g.valor) }) : `${formatDate(g.fecha)} · ${formatCop(g.valor)}`,
            accion: puedeEditar ? <ExpenseRowActions expense={g} portfolioId={c.id} /> : undefined,
          })}
        />
      </section>

      <div className="flex flex-col gap-3">
        <SeccionPlegada titulo={t("Settlements")} conteo={c.liquidaciones.length}>
          <TablaResponsiva
            etiqueta={t("Settlements")}
            columns={liquidationColumns}
            rows={c.liquidaciones}
            getRowKey={(l, i) => `${l.fecha}-${i}`}
            density="compact"
            emptyTitle={t("No settlements")}
            emptyDescription={t("This portfolio's cash settlements will appear here.")}
            filaCelular={(l) => ({
              titulo: l.periodo,
              detalle: t("{date} · Commission {cop}", { date: formatDate(l.fecha), cop: formatCop(l.comision) }),
              fin: formatCop(l.cobrado),
            })}
          />
        </SeccionPlegada>
        <SeccionPlegada titulo={t("Capital injections")} conteo={c.inyecciones.length}>
          <TablaResponsiva
            etiqueta={t("Capital injections")}
            columns={injectionColumns}
            rows={c.inyecciones}
            getRowKey={(i, idx) => `${i.fecha}-${idx}`}
            density="compact"
            emptyTitle={t("No cash injections")}
            emptyDescription={t("Capital contributions to the portfolio will appear here.")}
            filaCelular={(i) => ({ titulo: i.comentario || t("Capital contribution"), detalle: formatDate(i.fecha), fin: formatCop(i.valor) })}
          />
        </SeccionPlegada>
      </div>
    </div>
  );
}
