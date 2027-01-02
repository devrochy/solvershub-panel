import Link from "next/link";
import { redirect } from "next/navigation";
import { Clock, Gift, Users } from "lucide-react";

import { TarjetaDeCodigo } from "@/components/domain/referidos/tarjeta-de-codigo";
import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { StatusBadge } from "@/components/domain/status-badge";
import { TablaResponsiva } from "@/components/domain/tabla-responsiva";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { Column } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { KpiTile } from "@/components/ui/kpi-tile";
import { PageHeader } from "@/components/ui/page-header";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { apiFetch, getBusinessTimezone } from "@/lib/api/server";
import type { ReferidosMiCodigo, ReferidosPagina, ReferidosReferido } from "@/lib/api/types";
import { formatNumber } from "@/lib/format";
import {
  ESTADOS_DE_REFERIDO,
  REFERIDO_FILTRO,
  REFERIDO_STATUS,
  consultaDeReferidos,
  detalleDelReferido,
  enlaceDeReferidos,
  esperaEnPalabras,
  estadoValido,
  fechaDelReferido,
  reglasDelPrograma,
  type FiltrosDeReferidos,
} from "@/lib/referidos";
import { t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Referrals") };
}

const creditos = (n: number | null) => (n == null ? "—" : `${formatNumber(n)} cr`);

/**
 * Cuenta → Referidos (SPEC-55, ADR-0214, HU-REF-11): el código y el enlace del negocio, lo que ganó,
 * lo que está en espera y la lista de sus referidos. Solo el owner (sección `referidos`); la API
 * devuelve 403 al resto y la página los lleva al resumen.
 */
export default async function ReferidosPage({ searchParams }: { searchParams: Promise<FiltrosDeReferidos> }) {
  const sp = await searchParams;
  const [codigo, lista, zona] = await Promise.all([
    apiFetch<ReferidosMiCodigo>("/referidos/mi-codigo"),
    apiFetch<ReferidosPagina>(`/referidos/mis-referidos${consultaDeReferidos(sp)}`),
    getBusinessTimezone(),
  ]);
  if ((!codigo.ok && codigo.status === 403) || (!lista.ok && lista.status === 403)) redirect("/dashboard");

  const cabecera = (
    <PageHeader
      title={t("Referrals")}
      description={t("Recommend SolversHub to another business and get gift credits when they pay for their first plan.")}
    />
  );
  if (!codigo.ok || !lista.ok) {
    return (
      <div className="flex flex-col gap-6">
        {cabecera}
        <ErrorDeCarga
          titulo={t("We couldn't load your referrals")}
          detalle={!codigo.ok ? codigo.error : !lista.ok ? lista.error : undefined}
        />
      </div>
    );
  }

  const { programa } = codigo.data;
  const { items, next_cursor, resumen } = lista.data;
  const estado = estadoValido(sp.estado);

  const columns: Column<ReferidosReferido>[] = [
    { key: "negocio", header: t("Business"), cell: (r) => <span className="font-medium text-headline">{r.nombre}</span> },
    {
      key: "estado",
      header: t("Status"),
      cell: (r) => (
        <div className="flex flex-col items-start gap-1">
          <StatusBadge value={r.estado} map={REFERIDO_STATUS} />
          {r.motivo_publico && (r.estado === "anulado" || r.estado === "rechazado") && (
            <span className="text-xs text-text-soft">{r.motivo_publico}</span>
          )}
        </div>
      ),
    },
    { key: "plan", header: "Plan", cell: (r) => <span className="text-body">{r.plan_nombre ?? "—"}</span> },
    { key: "recompensa", header: t("Your reward"), align: "right", cell: (r) => <span className="tabular-nums text-body">{creditos(r.recompensa)}</span> },
    {
      key: "fecha",
      header: t("Date"),
      cell: (r) => <span className="whitespace-nowrap text-text-soft">{fechaDelReferido(r, zona) || "—"}</span>,
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      {cabecera}

      <TarjetaDeCodigo codigo={codigo.data.codigo} enlace={codigo.data.enlace} programaActivo={programa.activo} />

      <section aria-label={t("Summary of your referrals")} className="grid gap-4 sm:grid-cols-3">
        <KpiTile label={t("Credits earned")} value={formatNumber(resumen.creditos_ganados)} icon={<Gift className="h-4 w-4" aria-hidden />} tone="success" hint={t("Already in your balance")} />
        <KpiTile label={t("On hold")} value={formatNumber(resumen.creditos_en_espera)} icon={<Clock className="h-4 w-4" aria-hidden />} hint={t("Delivered {esperaEnPalabras} after the first payment", { esperaEnPalabras: esperaEnPalabras(programa.espera_dias) })} />
        <KpiTile label={t("Active referrals")} value={formatNumber(resumen.referidos_activos)} icon={<Users className="h-4 w-4" aria-hidden />} hint={t("{number} total", { number: formatNumber(resumen.referidos_total) })} />
      </section>

      <section aria-labelledby="mis-referidos" className="flex flex-col gap-4">
        <h2 id="mis-referidos" className="font-display text-sh-block text-headline">
          {t("My referrals")}
        </h2>
        <div className="overflow-x-auto max-sm:-mx-4 max-sm:w-[calc(100%+2rem)] max-sm:px-4">
          <SegmentedControl
            label={t("Referral status")}
            value={estado ?? ""}
            options={[
              { value: "", label: t("All"), href: enlaceDeReferidos(sp, { estado: undefined }) },
              ...ESTADOS_DE_REFERIDO.map((e) => ({
                value: e,
                label: `${REFERIDO_FILTRO[e]} (${formatNumber(resumen.por_estado[e] ?? 0)})`,
                href: enlaceDeReferidos(sp, { estado: e }),
              })),
            ]}
            className="w-max"
          />
        </div>
        {items.length === 0 ? (
          <div className="rounded-lg border border-border-soft bg-surface">
            <EmptyState
              title={sp.cursor ? t("No more referrals") : estado ? t("You have no referrals with this status") : t("You don't have any referrals yet")}
              description={
                estado || sp.cursor
                  ? t("Try another filter.")
                  : t("Share your code with another business. When they sign up and pay for their first plan, they'll appear here.")
              }
            />
          </div>
        ) : (
          <TablaResponsiva
            etiqueta={t("My referrals")}
            caption={t("Businesses that came with your code, from newest to oldest")}
            columns={columns}
            rows={items}
            getRowKey={(r) => r.id}
            filaCelular={(r) => ({
              titulo: r.nombre,
              detalle: [detalleDelReferido(r, zona), r.plan_nombre].filter(Boolean).join(" · "),
              fin: r.recompensa != null ? creditos(r.recompensa) : undefined,
            })}
          />
        )}
        {(next_cursor || sp.cursor) && (
          <div className="flex flex-wrap justify-end gap-2">
            {sp.cursor && (
              <Button asChild variant="outline" size="sm">
                <Link href={enlaceDeReferidos(sp, { cursor: undefined })}>{t("Back to the newest")}</Link>
              </Button>
            )}
            {next_cursor && (
              <Button asChild variant="outline" size="sm">
                <Link href={enlaceDeReferidos(sp, { cursor: next_cursor })}>{t("Older")}</Link>
              </Button>
            )}
          </div>
        )}
      </section>

      <Card>
        <CardHeader>
          <CardTitle as="h2">{t("How it works")}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <ul className="flex list-disc flex-col gap-1.5 pl-5 text-sm text-body">
            {reglasDelPrograma(programa).map((regla) => (
              <li key={regla}>{regla}</li>
            ))}
          </ul>
          {programa.recompensas.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full min-w-72 text-sm">
                <caption className="sr-only">{t("Gift credits by plan")}</caption>
                <thead>
                  <tr className="text-left text-text-soft">
                    <th scope="col" className="py-1.5 pr-4 font-medium">{t("Plan your referral pays for")}</th>
                    <th scope="col" className="py-1.5 pr-4 text-right font-medium">{t("You get")}</th>
                    <th scope="col" className="py-1.5 text-right font-medium">{t("Your referral gets")}</th>
                  </tr>
                </thead>
                <tbody>
                  {programa.recompensas.map((r) => (
                    <tr key={r.plan} className="border-t border-border-soft">
                      <th scope="row" className="py-1.5 pr-4 text-left font-medium text-headline">{r.plan_nombre}</th>
                      <td className="py-1.5 pr-4 text-right tabular-nums">{creditos(r.referidor)}</td>
                      <td className="py-1.5 text-right tabular-nums">{creditos(r.referido)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
