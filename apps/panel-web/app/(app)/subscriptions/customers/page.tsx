import { AvisoDeAlcance } from "@/app/(app)/subscriptions/_components/aviso-de-alcance";
import { FiltrosClientes } from "@/app/(app)/subscriptions/_components/filtros";
import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { MenuDeFila } from "@/components/domain/menu-de-fila";
import { TablaResponsiva } from "@/components/domain/tabla-responsiva";
import { ListPage } from "@/components/templates/list-page";
import type { Column } from "@/components/ui/data-table";
import { DropdownMenuLinkItem } from "@/components/ui/dropdown-menu";
import { Pagination } from "@/components/ui/pagination";
import { apiFetch } from "@/lib/api/server";
import type { ClienteConSuscripcion, ClientesConSuscripcionPage, SubscriptionProviderSettings } from "@/lib/api/types";
import { formatCop } from "@/lib/format";
import {
  conQuery,
  consultaClientesSuscripcion,
  enlaceDePagina,
  mesLegible,
  nombreDelCliente,
  textoDeMora,
  type FiltrosClientesSuscripcion,
} from "@/lib/suscripciones-admin";
import { localized, t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Customers with a subscription") };
}

const cabecera = localized(() => ({ title: t("Customers with a subscription"), helpSection: "subscriptions" }));

/** «1 vigente», «2 vigentes de 3»: las canceladas cuentan solo en el total. */
function vigentes(c: ClienteConSuscripcion): string {
  const base = c.vivas === 1 ? t("1 current") : t("{vivas} current", { vivas: c.vivas });
  return c.suscripciones > c.vivas ? t("{base} of {suscripciones}", { base, suscripciones: c.suscripciones }) : base;
}

function ultimoPago(c: ClienteConSuscripcion): string {
  return c.ultimo_periodo_pagado ? t("Paid {mesLegible}", { mesLegible: mesLegible(c.ultimo_periodo_pagado) }) : t("Hasn't paid yet");
}

/**
 * Clientes con suscripción (SUS-11): en palabras («1 vigente», «Pagó octubre de 2026»), la fila
 * abre sus suscripciones y la ficha del cliente va en «Más acciones».
 */
export default async function ClientesConSuscripcionPage({
  searchParams,
}: {
  searchParams: Promise<FiltrosClientesSuscripcion>;
}) {
  const sp = await searchParams;
  const qs = consultaClientesSuscripcion(sp);
  const [res, proveedor] = await Promise.all([
    apiFetch<ClientesConSuscripcionPage>(`/pack/pack_subscriptions/clientes${conQuery(qs)}`),
    apiFetch<SubscriptionProviderSettings>("/admin/settings/subscription-provider"),
  ]);
  if (!res.ok) {
    return (
      <ListPage header={cabecera} filters={<FiltrosClientes />}>
        <ErrorDeCarga titulo={t("We couldn't load the customers")} detalle={res.error} />
      </ListPage>
    );
  }
  const { items, page, has_more, total } = res.data;
  const suscripcionesDe = (c: ClienteConSuscripcion) => `/subscriptions/list?cliente_id=${c.cliente.id}`;
  const menu = (c: ClienteConSuscripcion) => (
    <MenuDeFila etiqueta={t("More actions for {nombreDelCliente}", { nombreDelCliente: nombreDelCliente(c.cliente) })}>
      <DropdownMenuLinkItem href={suscripcionesDe(c)}>{t("View their subscriptions")}</DropdownMenuLinkItem>
      <DropdownMenuLinkItem href={`/leads?cliente=${c.cliente.id}&agente=suscripciones`}>{t("Open customer profile")}</DropdownMenuLinkItem>
    </MenuDeFila>
  );

  const columns: Column<ClienteConSuscripcion>[] = [
    {
      key: "cliente",
      header: t("Customer"),
      cell: (c) => (
        <div className="flex min-w-0 flex-col">
          <span className="truncate font-medium text-headline">{nombreDelCliente(c.cliente)}</span>
          {c.cliente.telefono && c.cliente.nombre && (
            <span className="truncate text-xs text-text-soft">{c.cliente.telefono}</span>
          )}
        </div>
      ),
    },
    {
      key: "planes",
      header: t("Plans"),
      cell: (c) => (
        <div className="flex flex-col">
          <span className="text-body">{c.planes.length ? c.planes.join(", ") : "—"}</span>
          <span className="text-xs text-text-soft">{vigentes(c)}</span>
        </div>
      ),
    },
    {
      key: "debe",
      header: t("Owes"),
      align: "right",
      cell: (c) => (
        <div className="flex flex-col items-end">
          <span className="tabular-nums text-headline">{c.deuda ? formatCop(c.deuda) : t("Up to date")}</span>
          {c.en_mora > 0 && <span className="whitespace-nowrap text-xs text-status-danger-fg">{textoDeMora(c.dias_mora)}</span>}
        </div>
      ),
    },
    { key: "pagado", header: t("Last payment"), cell: (c) => <span className="text-body">{ultimoPago(c)}</span> },
    {
      key: "acciones",
      header: <span className="sr-only">{t("Actions")}</span>,
      align: "right",
      cell: (c) => <div className="relative z-10 flex justify-end">{menu(c)}</div>,
    },
  ];

  return (
    <ListPage header={cabecera} filters={<FiltrosClientes />}>
      <AvisoDeAlcance proveedor={proveedor.ok ? proveedor.data : null} />
      <TablaResponsiva
        etiqueta={t("Customers with a subscription")}
        columns={columns}
        rows={items}
        getRowKey={(c) => c.cliente.id}
        getRowHref={suscripcionesDe}
        getRowLabel={(c) => t("View {nombreDelCliente}'s subscriptions", { nombreDelCliente: nombreDelCliente(c.cliente) })}
        filaCelular={(c) => ({
          titulo: nombreDelCliente(c.cliente),
          detalle: (
            <span className={c.en_mora > 0 ? "text-status-danger-fg" : undefined}>
              {c.planes.join(", ") || t("No plan")} · {c.en_mora > 0 ? textoDeMora(c.dias_mora) : ultimoPago(c)}
            </span>
          ),
          fin: c.deuda ? formatCop(c.deuda) : undefined,
          accion: menu(c),
          href: suscripcionesDe(c),
        })}
        emptyTitle={t("No customers with a subscription")}
        emptyDescription={t("When a customer buys a plan, they'll appear here with what they owe.")}
        caption={t("Customers with a subscription")}
        serverPaginated
      />
      <Pagination
        page={page}
        hasMore={has_more}
        total={total}
        label={t("customers")} singular={t("customer")}
        makeHref={(target) => enlaceDePagina("/subscriptions/customers", qs, target)}
      />
    </ListPage>
  );
}
