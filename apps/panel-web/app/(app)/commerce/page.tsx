import Link from "next/link";
import { Plus } from "lucide-react";

import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { TablaResponsiva } from "@/components/domain/tabla-responsiva";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Column } from "@/components/ui/data-table";
import { KpiTile } from "@/components/ui/kpi-tile";
import { BotonAjustesModulo } from "@/components/domain/boton-ajustes-modulo";
import { PageHeader } from "@/components/ui/page-header";
import { apiFetch, getBusinessCurrency } from "@/lib/api/server";
import type { Order } from "@/lib/api/types";
import { etiquetaDelPedido } from "@/lib/confirmar-pedido";
import { formatMoney, formatNumber } from "@/lib/format";
import { hrefPedidos } from "@/lib/pedidos";
import { agotadas, cuandoFue, pagoDePedido, productosDelPedido, vendidoEnElMes, type Variante } from "@/lib/ventas";
import { t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Sales") };
}

/** Lo que la API entrega de una vez: con más pedidos en el mes, la cifra dice «más de». */
const TOPE = 200;

const nombreDe = (o: Order) => o.customer_name ?? o.delivery_full_name ?? t("Unnamed customer");

/**
 * Resumen de Ventas (VEN-01): lo que pide acción hoy (por despachar, pagos pendientes, agotados) y
 * lo vendido en el mes. Cada cifra abre su lista ya filtrada; debajo, los últimos pedidos.
 */
export default async function VentasPage() {
  const [ultimos, porDespachar, pendientes, pagados, productos, moneda] = await Promise.all([
    apiFetch<Order[]>("/pack/commerce/orders?limit=5"),
    apiFetch<Order[]>("/pack/commerce/orders?estado=abierto&limit=1"),
    apiFetch<Order[]>(`/pack/commerce/orders?pago=pendiente&limit=${TOPE}`),
    apiFetch<Order[]>(`/pack/commerce/orders?pago=pagado&limit=${TOPE}`),
    apiFetch<{ name: string; variants: Variante[] }[]>("/pack/commerce/products"),
    getBusinessCurrency(),
  ]);

  const header = (
    <PageHeader
      title={t("Sales")}
      description={t("Orders, catalog and promotions your assistant sells with.")}
      helpSection="ventas"
      actions={
        <>
          <BotonAjustesModulo pack="pack_commerce" modulo={t("Sales")} />
          <Button asChild variant="accent">
            <Link href="/commerce/products?producto=nuevo" scroll={false}>
              <Plus className="h-4 w-4" aria-hidden /> {t("New product")}
            </Link>
          </Button>
        </>
      }
    />
  );
  if (!ultimos.ok) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        <ErrorDeCarga titulo={t("We couldn't load Sales")} detalle={ultimos.error} />
      </div>
    );
  }

  const nPorDespachar = porDespachar.ok ? (porDespachar.total ?? porDespachar.data.length) : null;
  const sinPagar = pendientes.ok ? pendientes.data.filter((o) => o.status !== "cancelado" && o.status !== "expirado") : [];
  const nPendientes = pendientes.ok ? (pendientes.total ?? pendientes.data.length) : null;
  const vendido = pagados.ok ? vendidoEnElMes(pagados.data) : null;
  const vendidoIncompleto = pagados.ok && pagados.data.length >= TOPE;
  const sinStock = productos.ok ? agotadas(productos.data) : null;

  const columns: Column<Order>[] = [
    {
      key: "pedido",
      header: t("Order"),
      cell: (o) => (
        <div className="flex min-w-0 flex-col">
          <span className="truncate font-medium text-headline">{nombreDe(o)}</span>
          <span className="text-xs text-text-soft">
            {o.public_order_number} · {cuandoFue(o.created_at)}
          </span>
        </div>
      ),
    },
    { key: "productos", header: t("Products"), cell: (o) => <span className="text-body">{productosDelPedido(o.line_items)}</span> },
    {
      key: "pago",
      header: t("Payment"),
      cell: (o) => {
        const p = pagoDePedido(o.payment_status);
        return <Badge variant={p.tono}>{p.label}</Badge>;
      },
    },
    {
      key: "estado",
      header: t("Status"),
      cell: (o) => {
        const e = etiquetaDelPedido(o);
        return <Badge variant={e.tono}>{e.label}</Badge>;
      },
    },
    { key: "total", header: "Total", align: "right", cell: (o) => <span className="font-medium tabular-nums text-headline">{formatMoney(o.total, moneda)}</span> },
  ];

  return (
    <div className="flex flex-col gap-6">
      {header}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiTile
          label={t("To ship")}
          value={nPorDespachar === null ? "—" : formatNumber(nPorDespachar)}
          hint={nPorDespachar ? t("Confirmed orders not shipped") : t("Nothing pending delivery")}
          tone={nPorDespachar ? "warning" : "default"}
          href={hrefPedidos({ estado: "abierto" })}
        />
        <KpiTile
          label={t("Payment pending")}
          value={nPendientes === null ? "—" : formatNumber(nPendientes)}
          hint={
            sinPagar.length
              ? t("{money} to collect", { money: formatMoney(sinPagar.reduce((s, o) => s + o.total, 0), moneda) })
              : t("No open orders unpaid")
          }
          tone={sinPagar.length ? "warning" : "default"}
          href={hrefPedidos({ pago: "pendiente" })}
        />
        <KpiTile
          label={t("Sold this month")}
          value={vendido ? (vendidoIncompleto ? t("More than {money}", { money: formatMoney(vendido.total, moneda) }) : formatMoney(vendido.total, moneda)) : "—"}
          hint={vendido ? (vendido.pedidos === 1 ? t("1 paid order") : t("{number} paid orders", { number: formatNumber(vendido.pedidos) })) : undefined}
          href={hrefPedidos({ pago: "pagado" })}
        />
        <KpiTile
          label={t("Out of stock||agotados")}
          value={sinStock ? formatNumber(sinStock.variantes) : "—"}
          hint={sinStock?.ejemplo ? (sinStock.variantes > 1 ? t("{ejemplo} and others", { ejemplo: sinStock.ejemplo }) : sinStock.ejemplo) : t("Everything is in stock")}
          tone={sinStock?.variantes ? "danger" : "default"}
          href="/commerce/products"
        />
      </div>

      <section className="flex flex-col gap-3" aria-labelledby="ultimos-pedidos">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="ultimos-pedidos" className="font-display text-lg font-semibold text-headline">
            {t("Latest orders")}
          </h2>
          {ultimos.data.length > 0 && (
            <Link href="/commerce/orders" className="text-sm text-link hover:underline">
              {t("View all||todos")}
            </Link>
          )}
        </div>
        <TablaResponsiva
          etiqueta={t("Latest orders")}
          caption={t("Latest orders")}
          columns={columns}
          rows={ultimos.data}
          getRowKey={(o) => o.id}
          getRowHref={(o) => hrefPedidos({ pedido: o.id })}
          getRowLabel={(o) => t("Open order {public_order_number} from {nombreDe}", { public_order_number: o.public_order_number, nombreDe: nombreDe(o) })}
          emptyTitle={t("No orders yet")}
          emptyDescription={t("When the assistant closes a sale on WhatsApp, the order arrives here.")}
          filaCelular={(o) => ({
            titulo: nombreDe(o),
            detalle: `${cuandoFue(o.created_at)} · ${pagoDePedido(o.payment_status).label} · ${etiquetaDelPedido(o).label}`,
            fin: formatMoney(o.total, moneda),
            href: hrefPedidos({ pedido: o.id }),
          })}
        />
      </section>
    </div>
  );
}
