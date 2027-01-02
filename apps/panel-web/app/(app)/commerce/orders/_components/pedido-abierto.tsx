"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

import { BotonSiguientePaso, MasAccionesDePedido } from "@/app/(app)/commerce/orders/_components/cambiar-estado";
import { ComprobanteDelPedido } from "@/app/(app)/commerce/orders/_components/comprobante-del-pedido";
import { PorConfirmar } from "@/app/(app)/commerce/orders/_components/confirmar-pedido";
import { DevolverProductos, HistoriaDeDevoluciones } from "@/app/(app)/commerce/orders/_components/devoluciones";
import { RegistrarPago } from "@/app/(app)/commerce/orders/_components/registrar-pago";
import { ResolverPago } from "@/app/(app)/commerce/orders/_components/resolver-pago";
import { motivoDelCierre, sePuedeCobrar, sePuedeDevolver } from "@/lib/cobro-y-devolucion";
import { esperaConfirmacion, etiquetaDelPedido } from "@/lib/confirmar-pedido";
import { pedidoCerrado } from "@/lib/pago-por-resolver";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import type { Order, OrderDetail } from "@/lib/api/types";
import { enlaceTelefono, enlaceWhatsApp } from "@/lib/clientes";
import { formatMoney } from "@/lib/format";
import { cuandoFue, formaDeEntrega, metodoDePago, pagoDePedido } from "@/lib/ventas";
import { t } from "@/lib/i18n";

function Bloque({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-sh-label font-medium text-text-soft">{titulo}</h3>
      {children}
    </section>
  );
}

/** Quién compró en la tienda. Lo escribió el comprador y nadie lo comprobó: por eso se sugiere llamar antes de confirmar. */
function Comprador({ comprador: c }: { comprador: OrderDetail | "sin-cargar" }) {
  if (c === "sin-cargar") return <p className="text-sm text-text-soft">{t("We couldn't load the contact. Close the order and open it again.")}</p>;
  if (!c.buyer_phone && !c.buyer_email) return <p className="text-sm text-text-soft">{t("This order no longer keeps the buyer's details.")}</p>;
  const llamar = enlaceTelefono({ phone: c.buyer_phone });
  const escribir = enlaceWhatsApp({ phone: c.buyer_phone });
  return (
    <div className="flex flex-col gap-1 text-sm">
      {c.buyer_phone && <p className="text-body">{c.buyer_phone}</p>}
      {c.buyer_email && <a href={`mailto:${c.buyer_email}`} className="self-start break-all text-link hover:underline">{c.buyer_email}</a>}
      {llamar && (
        <p className="flex gap-4">
          <a href={llamar} className="text-link hover:underline">{t("Call")}</a>
          {escribir && <a href={escribir} target="_blank" rel="noopener noreferrer" className="text-link hover:underline">{t("Message on WhatsApp")}</a>}
        </p>
      )}
      <p className="text-text-soft">{t("Whoever bought entered these details. Check them before shipping.")}</p>
    </div>
  );
}

/**
 * Un pedido abierto en el cajón (VEN-03): qué pidió, a dónde va, cómo paga y un solo botón con el
 * paso siguiente. Los demás cambios (cancelar, marcar como vencido…) van en «Más acciones».
 */
export function PedidoAbierto({
  pedido,
  moneda,
  hrefFicha,
  detalle = null,
  alCerrar,
  puedeRevisarPagos = false,
}: {
  pedido: Order;
  moneda: string;
  /** Ficha del cliente en Clientes; `null` si la sesión no ve Clientes (HU-CRM-20). */
  hrefFicha: string | null;
  /** Lo que la lista no trae: devoluciones, factura y el comprador de la tienda. */
  detalle?: OrderDetail | "sin-cargar" | null;
  alCerrar: string;
  /** Escribir en Comercio: comprobantes (HU-COM-22) y confirmar pedidos de la tienda (HU-TDA-13). */
  puedeRevisarPagos?: boolean;
}) {
  const router = useRouter();
  const nombre = pedido.customer_name ?? pedido.delivery_full_name ?? t("Unnamed customer");
  const estado = etiquetaDelPedido(pedido);
  const pago = pagoDePedido(pedido.payment_status);
  const subtotal = pedido.line_items.reduce((suma, l) => suma + l.quantity * l.unit_price, 0);
  const otros = pedido.total - subtotal;
  const completo = detalle === "sin-cargar" ? null : detalle;
  const comprador = pedido.origin === "tienda" ? detalle : null;
  const lineas = completo?.line_items ?? pedido.line_items;
  const motivo = motivoDelCierre(pedido);

  return (
    <Sheet open onOpenChange={(abierto) => !abierto && router.replace(alCerrar, { scroll: false })}>
      <SheetContent
        title={nombre}
        description={`${pedido.public_order_number} · ${cuandoFue(pedido.created_at)}`}
        hero={
          <div className="flex flex-wrap gap-1.5">
            <Badge variant={pago.tono}>{pago.label}</Badge>
            <Badge variant={estado.tono}>{estado.label}</Badge>
            {pedido.origin === "tienda" && <Badge>{t("Store")}</Badge>}
          </div>
        }
        footer={
          <div className="flex w-full items-center justify-between gap-2">
            <MasAccionesDePedido pedido={pedido} conFactura={completo?.has_invoice} />
            <BotonSiguientePaso pedido={pedido} puedeConfirmar={puedeRevisarPagos} className="ml-auto" />
          </div>
        }
        className="sm:max-w-lg"
      >
        <div className="flex flex-col gap-6">
          {puedeRevisarPagos && esperaConfirmacion(pedido) && (
            <Bloque titulo={t("Confirmation")}>
              <PorConfirmar pedido={pedido} />
            </Bloque>
          )}
          {pedido.confirmed_at && !pedidoCerrado(pedido.status) && <p className="text-sm text-text-soft">{t("Order confirmed: {replace}.", { replace: cuandoFue(pedido.confirmed_at).toLowerCase().replace(/\.$/, "") })}</p>}
          {pedidoCerrado(pedido.status) && motivo && <p className="text-sm text-body">{t("Reason for closing: {status_reason}", { status_reason: motivo })}</p>}
          {pedido.status === "cancelado" && pedido.cancelled_at && (
            <p className="text-sm text-text-soft">{t("Canceled: {cuando}", { cuando: cuandoFue(pedido.cancelled_at) })}</p>
          )}

          {comprador && (
            <Bloque titulo={t("Buyer")}>
              <Comprador comprador={comprador} />
            </Bloque>
          )}

          <Bloque titulo={t("Products")}>
            <ul className="flex flex-col gap-2 text-sm">
              {lineas.length === 0 && <li className="text-text-soft">{t("The order has no products.")}</li>}
              {lineas.map((l, i) => (
                <li key={`${l.name}-${i}`} className="flex items-baseline justify-between gap-3">
                  <span className="text-body">
                    {l.quantity} × {l.name}
                    {l.quantity > 1 && <span className="text-text-soft"> · {formatMoney(l.unit_price, moneda)} c/u</span>}
                    {Boolean(l.returned_quantity) && <span className="text-text-soft"> · {t("Returned: {n}", { n: l.returned_quantity ?? 0 })}</span>}
                  </span>
                  <span className="shrink-0 tabular-nums text-body">{formatMoney(l.quantity * l.unit_price, moneda)}</span>
                </li>
              ))}
              {Math.abs(otros) >= 1 && (
                <li className="flex items-baseline justify-between gap-3">
                  <span className="text-text-soft">{otros > 0 ? t("Delivery and other charges") : t("Discounts")}</span>
                  <span className="shrink-0 tabular-nums text-body">{formatMoney(otros, moneda)}</span>
                </li>
              )}
              <li className="flex items-baseline justify-between gap-3 border-t border-border-soft pt-2">
                <span className="font-medium text-headline">Total</span>
                <span className="shrink-0 font-semibold tabular-nums text-headline">{formatMoney(pedido.total, moneda)}</span>
              </li>
            </ul>
            {puedeRevisarPagos && completo && sePuedeDevolver(completo) && <DevolverProductos pedido={completo} />}
            {puedeRevisarPagos && detalle === "sin-cargar" && <p className="text-sm text-text-soft">{t("We couldn't load the returns. Close the order and open it again.")}</p>}
          </Bloque>

          {completo && completo.returns.length > 0 && (
            <Bloque titulo={t("Returns")}>
              <HistoriaDeDevoluciones pedido={completo} moneda={moneda} />
            </Bloque>
          )}

          <Bloque titulo={t("Delivery||entrega")}>
            <p className="text-sm text-body">
              {formaDeEntrega(pedido.delivery_method)}
              {pedido.delivery_address ? `: ${[pedido.delivery_address, comprador && comprador !== "sin-cargar" ? comprador.delivery_city : null].filter(Boolean).join(", ")}` : ""}
            </p>
            {pedido.delivery_full_name && pedido.delivery_full_name !== nombre && (
              <p className="text-sm text-text-soft">{t("{delivery_full_name} receives it", { delivery_full_name: pedido.delivery_full_name })}</p>
            )}
          </Bloque>

          <Bloque titulo={t("Payment")}>
            <p className="text-sm text-body">
              {metodoDePago(pedido.paid_method ?? pedido.payment_method)} · {pago.label.toLowerCase()}
            </p>
            {typeof pedido.cash_received === "number" && (
              <p className="text-sm text-text-soft">
                {t("Received {recibido} · Change {cambio}", { recibido: formatMoney(pedido.cash_received, moneda), cambio: formatMoney(pedido.cash_change ?? 0, moneda) })}
              </p>
            )}
            {pedido.paid_reference && <p className="break-words text-sm text-text-soft">{t("Reference: {referencia}", { referencia: pedido.paid_reference })}</p>}
            {pedido.paid_method && pedido.paid_at && <p className="text-sm text-text-soft">{t("Recorded: {cuando}", { cuando: cuandoFue(pedido.paid_at) })}</p>}
            {puedeRevisarPagos && sePuedeCobrar(pedido) && <RegistrarPago pedido={pedido} moneda={moneda} />}
            {puedeRevisarPagos && <ResolverPago pedido={pedido} />}
          </Bloque>

          {pedido.payment_method === "transferencia" && (
            <Bloque titulo={t("Receipt")}>
              <ComprobanteDelPedido key={`${pedido.status}-${pedido.payment_status}`} pedidoId={pedido.id} moneda={moneda} puedeEditar={Boolean(puedeRevisarPagos) && !pedidoCerrado(pedido.status) && pedido.payment_status !== "devuelto"} />
            </Bloque>
          )}

          {hrefFicha && (
            <Link href={hrefFicha} className="self-start text-sm text-link hover:underline">
              {t("View {nombre}'s profile", { nombre })}
            </Link>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
