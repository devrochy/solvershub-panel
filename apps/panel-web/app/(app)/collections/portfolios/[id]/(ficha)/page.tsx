import { notFound } from "next/navigation";

import { KpiTile } from "@/components/ui/kpi-tile";
import { getBusinessTimezone } from "@/lib/api/server";
import { fechaHoraDeApi } from "@/lib/cobranza/presentacion";
import { formatCop, formatNumber } from "@/lib/format";
import { cargarCartera } from "../_lib/cartera";
import { t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Portfolio details") };
}

export default async function CarteraResumenPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [res, zona] = await Promise.all([cargarCartera(id), getBusinessTimezone()]);
  if (!res.ok) {
    if (res.status === 404) notFound();
    return null; // el layout ya muestra el error
  }
  const c = res.data;
  // Tolerante a una API vieja (despliegue desfasado): sin campos nuevos no rompe.
  const mora = c.mora ?? 0;
  const cobrado30d = c.cobrado_30d ?? 0;
  const gastosTotal = c.gastos_total ?? 0;
  const base = `/collections/portfolios/${c.id}`;

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 md:grid-cols-3">
        <KpiTile label={t("Balance")} value={formatCop(c.saldo)} hint={t("{number} loans", { number: formatNumber(c.prestamos) })} size="hero" />
        <KpiTile
          label={t("Past due||mora")}
          value={formatCop(mora)}
          hint={mora > 0 ? t("Late installments") : undefined}
          tone={mora > 0 ? "danger" : "default"}
          size="hero"
        />
        <KpiTile label={t("Collected, 30 days")} value={formatCop(cobrado30d)} size="hero" />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <KpiTile label={t("Customers")} value={formatNumber(c.clientes)} size="compact" href={`${base}/customers`} />
        <KpiTile
          label={t("Current cash")}
          value={formatCop(c.caja.saldo_actual)}
          hint={c.caja.actualizado ? t("Updated {fechaHoraDeApi}", { fechaHoraDeApi: fechaHoraDeApi(c.caja.actualizado, zona) }) : undefined}
          size="compact"
          href={`${base}/cash`}
        />
        <KpiTile label={t("Expenses")} value={formatCop(gastosTotal)} size="compact" href={`${base}/cash`} />
      </div>
    </div>
  );
}
