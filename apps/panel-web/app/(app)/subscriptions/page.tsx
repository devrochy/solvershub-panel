import Link from "next/link";

import { BotonAjustesModulo } from "@/components/domain/boton-ajustes-modulo";
import { AvisoDeAlcance } from "@/app/(app)/subscriptions/_components/aviso-de-alcance";
import { DatosDePruebaDelModulo } from "@/components/domain/datos-de-prueba-modulo";
import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { StatusBadge, SUBSCRIPTION_SITUATION } from "@/components/domain/status-badge";
import { TablaResponsiva } from "@/components/domain/tabla-responsiva";
import { DashboardPage } from "@/components/templates/dashboard-page";
import { DataTable, type Column } from "@/components/ui/data-table";
import { KpiTile } from "@/components/ui/kpi-tile";
import { apiFetch } from "@/lib/api/server";
import type {
  CohorteSuscripciones,
  EstadoDatosDePruebaModulo,
  MetricasSuscripciones,
  SubscriptionProviderSettings,
  SuscripcionItem,
  SuscripcionesPage,
} from "@/lib/api/types";
import { formatMoney, formatNumber } from "@/lib/format";
import {
  mesLegible,
  nombreDelCliente,
  porcentaje,
  retencion,
  retencionPorPlan,
  situacion,
  textoDeDescuentoVigente,
  textoDeMora,
  tramosEnUnaLinea,
  variacion,
} from "@/lib/suscripciones-admin";
import { t, tr } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Subscriptions overview") };
}

const ANTERIOR = () => t("last month");

function delta(actual: number, anterior: number, versus = ANTERIOR()) {
  const v = variacion(actual, anterior);
  return v == null ? undefined : { value: v, versus };
}

function contar(n: number, uno: string, varios: string, ninguno?: string) {
  if (n === 0 && ninguno) return ninguno;
  return n === 1 ? `1 ${uno}` : `${formatNumber(n)} ${varios}`;
}

/**
 * Resumen de Suscripciones (SUS-01 a 04): una frase con lo que cobras y lo que te deben, tres
 * tarjetas, quién debe y cuánto se quedan. Las fórmulas viven en «¿Cómo se calcula?».
 */
export default async function ResumenSuscripcionesPage() {
  const [metricas, conMora, proveedor, datosPrueba] = await Promise.all([
    apiFetch<MetricasSuscripciones>("/pack/pack_subscriptions/metricas"),
    apiFetch<SuscripcionesPage>("/pack/pack_subscriptions/suscripciones?con_mora=true&page_size=5"),
    apiFetch<SubscriptionProviderSettings>("/admin/settings/subscription-provider"),
    apiFetch<EstadoDatosDePruebaModulo>("/admin/datos-de-prueba/suscripciones"),
  ]);
  // SUS-02: la tarjeta de datos de prueba solo aparece cuando ofrece algo (generar o borrar).
  const conDatosDePrueba = datosPrueba.ok && (datosPrueba.data.disponible || Boolean(datosPrueba.data.lote));
  const aviso = (
    <>
      <AvisoDeAlcance proveedor={proveedor.ok ? proveedor.data : null} />
      {conDatosDePrueba && <DatosDePruebaDelModulo modulo="suscripciones" estado={datosPrueba.data} />}
    </>
  );
  const cabecera = {
    title: t("Subscriptions"),
    helpSection: "subscriptions",
    actions: <BotonAjustesModulo pack="pack_subscriptions" modulo={t("Subscriptions")} />,
  };

  if (!metricas.ok) {
    return (
      <DashboardPage header={cabecera} notices={aviso}>
        <div className="col-span-full">
          <ErrorDeCarga titulo={t("We couldn't load the overview")} detalle={metricas.error} />
        </div>
      </DashboardPage>
    );
  }
  const m = metricas.data;
  const dinero = (v: number) => formatMoney(v, m.moneda);
  const deben: SuscripcionItem[] = conMora.ok ? conMora.data.items : [];
  const totalDeben = conMora.ok ? conMora.data.total : 0;
  const descuento = textoDeDescuentoVigente(m, m.moneda);
  const noSuman = [
    m.en_prueba > 0 && contar(m.en_prueba, t("on trial"), t("on trial")),
    m.pausadas > 0 && contar(m.pausadas, t("paused"), t("paused||pausadas")),
    m.vencidas > 0 && contar(m.vencidas, t("past due"), t("past due||vencidas")),
  ].filter(Boolean);

  const debenColumns: Column<SuscripcionItem>[] = [
    {
      key: "cliente",
      header: t("Customer"),
      cell: (s) => (
        <div className="flex min-w-0 flex-col">
          <span className="truncate font-medium text-headline">{nombreDelCliente(s.cliente)}</span>
          <span className="truncate text-xs text-text-soft">{s.plan}</span>
        </div>
      ),
    },
    { key: "estado", header: t("Status"), cell: (s) => <StatusBadge value={situacion(s)} map={SUBSCRIPTION_SITUATION} /> },
    {
      key: "debe",
      header: t("Owes"),
      align: "right",
      cell: (s) => (
        <div className="flex flex-col items-end">
          <span className="tabular-nums text-headline">{formatMoney(s.deuda, s.moneda)}</span>
          <span className="whitespace-nowrap text-xs text-status-danger-fg">{textoDeMora(s.dias_mora)}</span>
        </div>
      ),
    },
  ];

  const cohorteColumns: Column<CohorteSuscripciones>[] = [
    { key: "cohorte", header: t("Sign-up month"), cell: (c) => mesLegible(c.cohorte) },
    { key: "plan", header: "Plan", cell: (c) => c.plan },
    { key: "altas", header: t("Sign-ups"), align: "right", cell: (c) => <span className="tabular-nums">{c.altas}</span> },
    { key: "siguen", header: t("Still active"), align: "right", cell: (c) => <span className="tabular-nums">{c.vigentes}</span> },
    {
      key: "retencion",
      header: t("Stay"),
      align: "right",
      cell: (c) => <span className="tabular-nums text-headline">{retencion(c.altas, c.vigentes)}</span>,
    },
  ];
  const quedan = retencionPorPlan(m.cohortes);

  return (
    <DashboardPage header={cabecera} notices={aviso}>
      <div className="col-span-full flex flex-col gap-1">
        <p className="text-lg text-body">
          {tr("You charge <0>{dinero} per month</0> from {contar}.", { dinero: dinero(m.mrr), contar: contar(m.activas, t("active subscription"), t("active subscriptions")) }, [(dentro) => <strong className="text-headline">{dentro}</strong>])}{" "}
          {m.mora.monto > 0 && (
            <span className="text-status-danger-fg">
              {totalDeben > 0
                ? `${contar(totalDeben, t("subscription owes"), t("subscriptions owe"))} ${dinero(m.mora.monto)}.`
                : t("You're owed {dinero}.", { dinero: dinero(m.mora.monto) })}
            </span>
          )}
        </p>
        {m.pendientes_de_pago > 0 && (
          <Link href="/subscriptions/list?estado=pendiente_pago" className="w-fit text-sm text-link hover:underline">
            {m.pendientes_de_pago === 1
              ? t("1 sign-up awaiting its first payment")
              : t("{number} sign-ups awaiting their first payment", { number: formatNumber(m.pendientes_de_pago) })}
          </Link>
        )}
      </div>

      <div className="col-span-full grid gap-4 sm:grid-cols-3">
        <KpiTile
          label={t("Recurring revenue")}
          value={dinero(m.mrr)}
          delta={delta(m.mrr, m.mrr_mes_anterior)}
          hint={descuento ? t("What you charge each month. {descuento}", { descuento }) : t("What you charge each month.")}
        />
        <KpiTile
          label={t("Past due")}
          value={dinero(m.mora.monto)}
          tone={m.mora.cargos > 0 ? "danger" : "default"}
          href="/subscriptions/payments?vencidos=1"
          hint={m.mora.cargos > 0 ? t("{contar} unpaid", { contar: contar(m.mora.cargos, t("overdue charge"), t("overdue charges")) }) : t("Nobody owes you.")}
        />
        <KpiTile
          label={t("This month")}
          value={`${contar(m.altas_mes, t("new subscription"), t("new subscriptions"), t("No sign-ups"))} · ${contar(m.bajas_mes, t("cancellation"), t("cancellations"), t("no cancellations"))}`}
          hint={t("Last month: {contar} and {contar2}.", { contar: contar(m.altas_mes_anterior, t("new subscription"), t("new subscriptions"), t("no sign-ups")), contar2: contar(m.bajas_mes_anterior, t("cancellation"), t("cancellations"), t("no cancellations||ninguna-baja")) })}
        />
      </div>

      <details className="col-span-full text-sm text-body">
        <summary className="w-fit cursor-pointer text-link hover:underline">{t("How is it calculated?")}</summary>
        <ul className="mt-2 flex list-disc flex-col gap-1 pl-5">
          <li>
            {noSuman.length > 0 ? t("Recurring revenue adds up what active subscriptions pay per month: a quarterly plan counts as one third and a yearly one as one twelfth. Trials, $0 plans and unpaid sign-ups don't count (today: {noSuman}).", { noSuman: noSuman.join(", ") }) : t("Recurring revenue adds up what active subscriptions pay per month: a quarterly plan counts as one third and a yearly one as one twelfth. Trials, $0 plans and unpaid sign-ups don't count.")}
          </li>
          <li>{t("The comparison with last month uses that month's closing figure; it's approximate.")}</li>
          {m.churn_mes != null && (
            <li>{t("This month, {porcentaje} of the subscriptions that were current on the first day left.", { porcentaje: porcentaje(m.churn_mes) })}</li>
          )}
          {m.otras_monedas > 0 && (
            <li>
              {t("Figures are in {moneda}. There are {contar} in another currency that aren't included here.", { moneda: m.moneda, contar: contar(m.otras_monedas, t("active subscription"), t("active subscriptions")) })}
            </li>
          )}
        </ul>
      </details>

      <section aria-labelledby="deben" className="col-span-full flex flex-col gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="deben" className="text-sh-block font-display text-headline">
            {t("Who owes")}
          </h2>
          {m.mora.cargos > 0 && <span className="text-sm text-text-soft">{tramosEnUnaLinea(m.mora.tramos)}</span>}
        </div>
        <TablaResponsiva
          etiqueta={t("Who owes")}
          columns={debenColumns}
          rows={deben}
          getRowKey={(s) => s.id}
          getRowHref={(s) => `/subscriptions/list/${s.id}`}
          getRowLabel={(s) => t("Open {nombreDelCliente}'s subscription", { nombreDelCliente: nombreDelCliente(s.cliente) })}
          filaCelular={(s) => ({
            titulo: nombreDelCliente(s.cliente),
            detalle: `${s.plan} · ${textoDeMora(s.dias_mora)}`,
            fin: formatMoney(s.deuda, s.moneda),
            href: `/subscriptions/list/${s.id}`,
          })}
          emptyTitle={t("Nobody owes you")}
          emptyDescription={t("All overdue charges are paid.")}
          caption={t("Who owes")}
        />
        {totalDeben > deben.length && (
          <Link href="/subscriptions/list?con_mora=1" className="w-fit text-sm text-link hover:underline">
            {t("View the {number} that owe", { number: formatNumber(totalDeben) })}
          </Link>
        )}
      </section>

      <section aria-labelledby="quedan" className="col-span-full flex flex-col gap-2">
        <h2 id="quedan" className="text-sh-block font-display text-headline">
          {t("How many stay")}
        </h2>
        {quedan.length === 0 ? (
          <p className="text-sm text-text-soft">
            {t("Once you have paid-plan sign-ups in the last six months, you'll see how many are still active.")}
          </p>
        ) : (
          <>
            <p className="text-body">{quedan.join(" · ")}.</p>
            <details className="text-sm">
              <summary className="w-fit cursor-pointer text-link hover:underline">{t("View by sign-up month")}</summary>
              <div className="mt-3">
                <DataTable
                  columns={cohorteColumns}
                  rows={m.cohortes}
                  getRowKey={(c) => `${c.cohorte}-${c.plan}`}
                  caption={t("How many stay, by sign-up month and plan")}
                />
              </div>
            </details>
          </>
        )}
      </section>
    </DashboardPage>
  );
}
