import Link from "next/link";

import { AvisoDeAlcance } from "@/app/(app)/subscriptions/_components/aviso-de-alcance";
import { ConfirmarPago } from "@/app/(app)/subscriptions/_components/confirmar-pago";
import { FiltrosSuscripciones } from "@/app/(app)/subscriptions/_components/filtros";
import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { StatusBadge, SUBSCRIPTION_SITUATION } from "@/components/domain/status-badge";
import { TablaResponsiva } from "@/components/domain/tabla-responsiva";
import { ListPage } from "@/components/templates/list-page";
import type { Column } from "@/components/ui/data-table";
import { Pagination } from "@/components/ui/pagination";
import { apiFetch } from "@/lib/api/server";
import type {
  CargosSuscripcionPage,
  Me,
  PlanOut,
  SubscriptionProviderSettings,
  SuscripcionItem,
  SuscripcionesPage,
} from "@/lib/api/types";
import { formatMoney } from "@/lib/format";
import {
  conQuery,
  consultaSuscripciones,
  enlaceDePagina,
  lineaDeSuscripcion,
  montosDeInscripcion,
  nombreDelCliente,
  opcionesDePlanes,
  periodicidadLabel,
  puedeAdministrar,
  situacion,
  type FiltrosSuscripciones as Filtros,
} from "@/lib/suscripciones-admin";
import { localized, t, tr } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Subscriptions") };
}

const cabecera = localized(() => ({ title: t("Subscriptions"), helpSection: "subscriptions" }));

/**
 * Lista de suscripciones (SUS-05, SUS-06): filtra al tocar, la fila abre la suscripción, el estado
 * dice una sola cosa y la línea de la derecha dice lo que debe o qué sigue. En el celular, filas.
 */
export default async function SuscripcionesListaPage({ searchParams }: { searchParams: Promise<Filtros> }) {
  const sp = await searchParams;
  const qs = consultaSuscripciones(sp);
  const [res, planes, proveedor, me] = await Promise.all([
    apiFetch<SuscripcionesPage>(`/pack/pack_subscriptions/suscripciones${conQuery(qs)}`),
    // SPEC-43: las opciones del filtro «Plan» salen del catálogo de planes, no de los productos.
    apiFetch<PlanOut[]>("/pack/pack_subscriptions/planes?incluir_inactivos=true"),
    apiFetch<SubscriptionProviderSettings>("/admin/settings/subscription-provider"),
    apiFetch<Me>("/admin/me"),
  ]);
  const filtros = <FiltrosSuscripciones planes={planes.ok ? opcionesDePlanes(planes.data) : []} />;
  if (!res.ok) {
    return (
      <ListPage header={cabecera} filters={filtros}>
        <ErrorDeCarga titulo={t("We couldn't load the subscriptions")} detalle={res.error} />
      </ListPage>
    );
  }
  const { items, page, has_more, total } = res.data;
  const puedeEscribir = me.ok && puedeAdministrar(me.data);
  // El cargo de la inscripción no cuenta en «Debe» (solo cobros de período): se busca aparte, y solo
  // si hay inscripciones esperando pago en esta página.
  const hayPendientes = items.some((s) => s.estado === "pendiente_pago");
  const cargosDeInscripcion = hayPendientes
    ? await apiFetch<CargosSuscripcionPage>(
        "/pack/pack_subscriptions/cargos?tipo=inscripcion&estado=pendiente&page_size=100",
      )
    : null;
  const montos = montosDeInscripcion(cargosDeInscripcion?.ok ? cargosDeInscripcion.data.items : []);
  const linea = (s: SuscripcionItem) => lineaDeSuscripcion(s, montos.get(s.id));
  const confirmar = (s: SuscripcionItem) =>
    puedeEscribir && s.estado === "pendiente_pago" ? (
      <ConfirmarPago
        suscripcionId={s.id}
        plan={s.plan}
        cliente={nombreDelCliente(s.cliente)}
        cargo={{ monto: montos.get(s.id) ?? s.valor_periodo, moneda: s.moneda, tipo: "inscripcion" }}
      />
    ) : null;

  const columns: Column<SuscripcionItem>[] = [
    {
      key: "cliente",
      header: t("Customer"),
      cell: (s) => (
        <div className="flex min-w-0 flex-col">
          <span className="truncate font-medium text-headline">{nombreDelCliente(s.cliente)}</span>
          {s.cliente.telefono && s.cliente.nombre && (
            <span className="truncate text-xs text-text-soft">{s.cliente.telefono}</span>
          )}
        </div>
      ),
    },
    {
      key: "plan",
      header: "Plan",
      cell: (s) => (
        <div className="flex flex-col">
          <span className="text-headline">{s.plan}</span>
          <span className="text-xs text-text-soft">
            {periodicidadLabel(s.periodicidad)} · {formatMoney(s.valor_periodo, s.moneda)}
          </span>
        </div>
      ),
    },
    {
      key: "estado",
      header: t("Status"),
      cell: (s) => (
        <span className="whitespace-nowrap">
          <StatusBadge value={situacion(s)} map={SUBSCRIPTION_SITUATION} />
        </span>
      ),
    },
    {
      key: "sigue",
      header: t("What's next"),
      cell: (s) => <span className={s.en_mora > 0 ? "text-status-danger-fg" : "text-body"}>{linea(s)}</span>,
    },
    {
      key: "acciones",
      header: <span className="sr-only">{t("Actions")}</span>,
      align: "right",
      cell: (s) => <div className="relative z-10 flex justify-end">{confirmar(s)}</div>,
    },
  ];

  const deUnCliente = sp.cliente_id ? items[0]?.cliente : undefined;

  return (
    <ListPage header={cabecera} filters={filtros}>
      <AvisoDeAlcance proveedor={proveedor.ok ? proveedor.data : null} />
      {sp.cliente_id && (
        <p className="text-sm text-body">
          {deUnCliente ? tr("Only {nombreDelCliente}'s subscriptions. <0>View all</0>", { nombreDelCliente: nombreDelCliente(deUnCliente) }, [(dentro) => <Link href="/subscriptions/list" className="text-link hover:underline">{dentro}</Link>]) : tr("Only one customer's subscriptions. <0>View all</0>", {}, [(dentro) => <Link href="/subscriptions/list" className="text-link hover:underline">{dentro}</Link>])}
        </p>
      )}
      <TablaResponsiva
        etiqueta={t("Subscriptions")}
        columns={columns}
        rows={items}
        getRowKey={(s) => s.id}
        getRowHref={(s) => `/subscriptions/list/${s.id}`}
        getRowLabel={(s) => t("Open {nombreDelCliente}'s subscription", { nombreDelCliente: nombreDelCliente(s.cliente) })}
        filaCelular={(s) => ({
          titulo: nombreDelCliente(s.cliente),
          detalle: (
            <span className={s.en_mora > 0 ? "text-status-danger-fg" : undefined}>
              {s.plan} · {linea(s)}
            </span>
          ),
          // Con «Confirmar pago» a la derecha no cabe también el estado: la línea ya dice qué espera.
          fin: confirmar(s) ? undefined : <StatusBadge value={situacion(s)} map={SUBSCRIPTION_SITUATION} />,
          accion: confirmar(s),
          href: `/subscriptions/list/${s.id}`,
        })}
        emptyTitle={t("No subscriptions")}
        emptyDescription={t("When a customer signs up for a plan, their subscription will appear here.")}
        caption={t("Subscriptions")}
        serverPaginated
      />
      <Pagination
        page={page}
        hasMore={has_more}
        total={total}
        label={t("subscriptions||suscripciones")} singular={t("subscription")}
        makeHref={(target) => enlaceDePagina("/subscriptions/list", qs, target)}
      />
    </ListPage>
  );
}
