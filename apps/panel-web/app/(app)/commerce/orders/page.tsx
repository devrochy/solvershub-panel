import Link from "next/link";

import { BotonSiguientePaso } from "@/app/(app)/commerce/orders/_components/cambiar-estado";
import { NuevoPedido } from "@/app/(app)/commerce/orders/_components/nuevo-pedido";
import { PedidoAbierto } from "@/app/(app)/commerce/orders/_components/pedido-abierto";
import { PedidosFilters } from "@/app/(app)/commerce/orders/_components/pedidos-filters";
import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { TablaResponsiva } from "@/components/domain/tabla-responsiva";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Column } from "@/components/ui/data-table";
import { PageHeader } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { apiFetch, getBusinessCurrency } from "@/lib/api/server";
import type { Me, Order, OrderDetail } from "@/lib/api/types";
import { hrefFicha, puedeVerClientes } from "@/lib/clientes";
import { etiquetaDelPedido } from "@/lib/confirmar-pedido";
import { formatMoney, formatNumber } from "@/lib/format";
import { variantesVendibles } from "@/lib/pedido-de-mostrador";
import { consultaPedidos, filtrosLimpios, hrefPedidos, paginaDe, PEDIDOS_POR_PAGINA, type FiltrosPedidos } from "@/lib/pedidos";
import { cuandoFue, ETAPAS, nombreDeVariante, pagoDePedido, productosDelPedido } from "@/lib/ventas";
import { t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Orders") };
}

/** Lo que entra en el tablero por etapa: la API no pagina más allá de 200. */
const TOPE_POR_ETAPA = 200;

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

type ProductoVendible = Parameters<typeof variantesVendibles>[0][number];

/** Número, de dónde vino (solo si fue la tienda, HU-TDA-07) y cuándo. */
const referencia = (o: Order) => [o.public_order_number, o.origin === "tienda" && t("Store"), cuandoFue(o.created_at)].filter(Boolean).join(" · ");
const nombreDe = (o: Order) => o.customer_name ?? o.delivery_full_name ?? t("Unnamed customer");

/**
 * Pedidos (VEN-02 a 05): la lista en palabras o el tablero por etapa; tocar un pedido lo abre en un
 * cajón con su siguiente paso. El estado se cambia ahí, no en cada fila.
 */
export default async function OrdersPage({ searchParams }: { searchParams: Promise<FiltrosPedidos> }) {
  const sp = await searchParams;
  const filtros = filtrosLimpios(sp);
  const porEtapa = filtros.vista === "etapas";
  const page = porEtapa ? 1 : paginaDe(sp.page);
  const consulta = consultaPedidos(porEtapa ? { ...sp, estado: "", page: "1" } : sp);
  if (porEtapa) consulta.set("limit", String(TOPE_POR_ETAPA));
  const nuevo = filtros.pedido === "nuevo";
  const [res, me, moneda, productosRes] = await Promise.all([
    apiFetch<Order[]>(`/pack/commerce/orders?${consulta.toString()}`),
    apiFetch<Me>("/admin/me"),
    getBusinessCurrency(),
    // El catálogo solo se pide cuando el cajón «Nuevo pedido» está abierto.
    nuevo ? apiFetch<ProductoVendible[]>("/pack/commerce/products") : Promise.resolve(null),
  ]);
  // HU-MOS-01: crear un pedido a mano es escribir en Comercio.
  const puedeVender = me.ok && (me.data.role === "master" || me.data.permissions?.pack_commerce === "write");

  const header = (
    <PageHeader
      title={t("Orders")}
      description={t("What the assistant sold and your counter sales. Tap an order to view it and move it to the next step.")}
      helpSection="ventas"
      actions={
        puedeVender ? (
          <Button asChild variant="accent">
            <Link href={hrefPedidos({ ...filtros, pedido: "nuevo" })} scroll={false}>
              {t("New order")}
            </Link>
          </Button>
        ) : undefined
      }
    />
  );
  if (!res.ok) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        <ErrorDeCarga titulo={t("We couldn't load the orders")} detalle={res.error} />
      </div>
    );
  }

  // HU-CRM-20: el cajón enlaza a la ficha del cliente solo si la sesión ve Clientes.
  const puedeAbrirFicha = me.ok && puedeVerClientes(me.data);
  // SPEC-48, HU-COM-22: confirmar o rechazar un comprobante es escribir en Ventas.
  const puedeRevisarPagos = me.ok && (me.data.role === "master" || me.data.permissions?.pack_commerce === "write");
  const total = res.total ?? res.data.length;
  const hayMas = (page - 1) * PEDIDOS_POR_PAGINA + res.data.length < total;
  const hayFiltros = Boolean(filtros.estado || filtros.pago || filtros.q || filtros.cliente);
  const nombreDelCliente = filtros.cliente ? (res.data.find((o) => o.customer_id === filtros.cliente)?.customer_name ?? null) : null;
  const hrefDe = (o: Order) => hrefPedidos({ ...filtros, pedido: o.id }, page);
  const enLista = filtros.pedido ? res.data.find((o) => o.id === filtros.pedido) : undefined;
  // La lista no trae las devoluciones ni la factura (HU-MOS-03), ni el contacto de quien compró en la tienda (HU-TDA-07).
  // Mientras esa compra no se confirme tampoco tiene ficha.
  // Se pide aunque no esté en la lista: al despacharlo sale del filtro «Por despachar» y su cajón sigue abierto (A-32).
  const detalle = enLista || UUID.test(filtros.pedido) ? await apiFetch<OrderDetail>(`/pack/commerce/orders/${enLista?.id ?? filtros.pedido}`) : null;
  const abierto: Order | undefined = enLista ?? (detalle?.ok ? detalle.data : undefined);
  const tieneFicha = abierto?.origin !== "tienda" || Boolean(detalle?.ok && detalle.data.customer_visible);

  const columns: Column<Order>[] = [
    {
      key: "cliente",
      header: t("Order"),
      cell: (o) => (
        <div className="flex min-w-0 flex-col">
          <span className="truncate font-medium text-headline">{nombreDe(o)}</span>
          <span className="text-xs text-text-soft">
            {referencia(o)}
          </span>
        </div>
      ),
    },
    { key: "productos", header: t("Products"), cell: (o) => <span className="text-body">{productosDelPedido(o.line_items)}</span> },
    {
      key: "pago",
      header: t("Payment"),
      cell: (o) => {
        const pago = pagoDePedido(o.payment_status);
        return <Badge variant={pago.tono}>{pago.label}</Badge>;
      },
    },
    {
      key: "estado",
      header: t("Status"),
      cell: (o) => {
        const estado = etiquetaDelPedido(o);
        return <Badge variant={estado.tono}>{estado.label}</Badge>;
      },
    },
    {
      key: "total",
      header: "Total",
      align: "right",
      cell: (o) => <span className="font-medium tabular-nums text-headline">{formatMoney(o.total, moneda)}</span>,
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      {header}
      <PedidosFilters filtros={filtros} nombreDelCliente={nombreDelCliente} />

      {porEtapa ? (
        <TableroPorEtapa pedidos={res.data} moneda={moneda} hrefDe={hrefDe} filtros={filtros} recortado={total > res.data.length} puedeConfirmar={puedeVender} />
      ) : (
        <>
          <TablaResponsiva
            etiqueta={t("Orders")}
            caption={t("Orders")}
            columns={columns}
            rows={res.data}
            getRowKey={(o) => o.id}
            getRowHref={hrefDe}
            getRowLabel={(o) => t("Open order {public_order_number} from {nombreDe}", { public_order_number: o.public_order_number, nombreDe: nombreDe(o) })}
            scrollAlAbrir={false}
            serverPaginated
            emptyTitle={hayFiltros ? t("No orders with this filter") : t("No orders yet")}
            emptyDescription={
              hayFiltros ? t("Try another filter or clear the search.") : t("When the assistant closes a sale on WhatsApp, the order arrives here.")
            }
            filaCelular={(o) => ({
              titulo: nombreDe(o),
              detalle: `${referencia(o)} · ${pagoDePedido(o.payment_status).label} · ${etiquetaDelPedido(o).label}`,
              fin: formatMoney(o.total, moneda),
              href: hrefDe(o),
            })}
          />
          <Pagination page={page} hasMore={hayMas} total={total} label={t("orders")} singular={t("order")} makeHref={(destino) => hrefPedidos({ ...filtros, pedido: "" }, destino)} />
        </>
      )}

      {nuevo && puedeVender && (
        <NuevoPedido
          catalogo={productosRes?.ok ? variantesVendibles(productosRes.data, nombreDeVariante) : []}
          moneda={moneda}
          alCerrar={hrefPedidos({ ...filtros, pedido: "" }, page)}
        />
      )}

      {abierto && (
        <PedidoAbierto
          key={`${abierto.id}-${abierto.status}-${abierto.confirmed_at ?? ""}`}
          pedido={abierto}
          moneda={moneda}
          detalle={detalle?.ok ? detalle.data : "sin-cargar"}
          hrefFicha={puedeAbrirFicha && tieneFicha ? hrefFicha(abierto.customer_id, { agente: "ventas" }) : null}
          alCerrar={hrefPedidos({ ...filtros, pedido: "" }, page)}
          puedeRevisarPagos={puedeRevisarPagos}
        />
      )}
    </div>
  );
}

/**
 * Vista «Por etapa» (la tarjeta de Pedidos): una columna por estado con el botón del paso
 * siguiente en cada tarjeta. Los cerrados (cancelados y vencidos) quedan a un enlace.
 */
function TableroPorEtapa({
  pedidos,
  moneda,
  hrefDe,
  filtros,
  recortado,
  puedeConfirmar,
}: {
  pedidos: Order[];
  moneda: string;
  hrefDe: (o: Order) => string;
  filtros: ReturnType<typeof filtrosLimpios>;
  recortado: boolean;
  puedeConfirmar: boolean;
}) {
  const cerrados = [
    { estado: "cancelado", titulo: t("Canceled||cancelados") },
    { estado: "expirado", titulo: t("Expired||vencidos") },
  ]
    .map((c) => ({ ...c, n: pedidos.filter((o) => o.status === c.estado).length }))
    .filter((c) => c.n > 0);
  return (
    <div className="flex flex-col gap-3">
      <div className="grid items-start gap-4 lg:grid-cols-3">
        {ETAPAS.map((etapa) => {
          const lista = pedidos.filter((o) => o.status === etapa.estado);
          return (
            <section key={etapa.estado} aria-label={etapa.titulo} className="flex flex-col gap-3 rounded-lg border border-border-soft bg-bg-deep p-3">
              <h2 className="flex items-center justify-between px-1 text-sm font-semibold text-headline">
                {etapa.titulo}
                <span className="text-xs font-normal tabular-nums text-text-soft">{formatNumber(lista.length)}</span>
              </h2>
              {lista.length === 0 && <p className="px-1 pb-2 text-sm text-text-soft">{etapa.vacio}</p>}
              {lista.map((o) => {
                const pago = pagoDePedido(o.payment_status);
                return (
                  <article key={o.id} className="relative flex flex-col gap-2 rounded-lg border border-border-soft bg-surface p-3.5">
                    <div className="flex items-baseline justify-between gap-3">
                      <Link
                        href={hrefDe(o)}
                        scroll={false}
                        className="truncate font-medium text-headline outline-none after:absolute after:inset-0 after:rounded-lg after:content-[''] focus-visible:after:outline-2 focus-visible:after:outline-focus"
                      >
                        {nombreDe(o)}
                      </Link>
                      <span className="shrink-0 font-semibold tabular-nums text-headline">{formatMoney(o.total, moneda)}</span>
                    </div>
                    <span className="text-xs text-text-soft">
                      {referencia(o)}
                    </span>
                    <span className="text-sm text-body">{productosDelPedido(o.line_items)}</span>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Badge variant={pago.tono}>{pago.label}</Badge>
                      <div className="relative z-10">
                        <BotonSiguientePaso pedido={o} variant="outline" puedeConfirmar={puedeConfirmar} />
                      </div>
                    </div>
                  </article>
                );
              })}
            </section>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-text-soft">
        {cerrados.length > 0 && <span>{t("Closed:")}</span>}
        {cerrados.map((c) => (
          <Link key={c.estado} href={hrefPedidos({ ...filtros, vista: "", estado: c.estado, pedido: "" })} className="text-link hover:underline">
            {c.titulo} ({formatNumber(c.n)})
          </Link>
        ))}
        {recortado && <span>{t("Showing the {TOPE_POR_ETAPA} most recent orders; use the list to see earlier ones.", { TOPE_POR_ETAPA })}</span>}
      </div>
    </div>
  );
}
