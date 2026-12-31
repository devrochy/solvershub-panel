import Link from "next/link";
import { notFound } from "next/navigation";

import { AccionesDeComprobante } from "@/app/(app)/invoicing/_components/acciones";
import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { StatusBadge } from "@/components/domain/status-badge";
import { ListPage } from "@/components/templates/list-page";
import { apiFetch, getBusinessTimezone } from "@/lib/api/server";
import type { Me } from "@/lib/api/types";
import {
  CAMPOS_DEL_CLIENTE,
  ENTREGA_DE_COMPROBANTE,
  ESTADO_DE_COMPROBANTE,
  nombresDeFaltantes,
  plazoDeDatos,
  puedeActuar,
  valorDelCampo,
  type DetalleDeComprobante,
} from "@/lib/facturacion";
import { formatDateTime, formatMoney } from "@/lib/format";
import { t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Receipt") };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function ComprobantePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const [res, me, zona] = await Promise.all([
    apiFetch<DetalleDeComprobante>(`/pack/invoicing/invoices/${id}`),
    apiFetch<Me>("/admin/me"),
    getBusinessTimezone(),
  ]);
  const cabecera = { title: t("Receipt"), helpSection: "facturacion" };
  if (!res.ok) {
    if (res.status === 404) notFound();
    return (
      <ListPage header={cabecera}>
        <ErrorDeCarga titulo={t("We couldn't load the receipt")} detalle={res.error} />
      </ListPage>
    );
  }
  const c = res.data;
  const puedeEscribir = me.ok && puedeActuar(me.data);
  const plazo = c.status === "esperando_datos" ? plazoDeDatos(c.data_deadline, c.data_overdue) : null;
  const moneda = c.currency;

  return (
    <ListPage
      header={{
        title: `${c.document_label}${c.number ? ` ${c.number}` : ""}`,
        description: c.customer_name ?? t("Unnamed"),
        helpSection: "facturacion",
      }}
    >
      <p className="text-sm">
        <Link href="/invoicing" className="text-link underline-offset-2 hover:underline">
          {t("← Back to Invoicing")}
        </Link>
      </p>
      <section aria-labelledby="estado" className="flex flex-col gap-3 rounded-lg border border-border-soft bg-surface px-5 py-4">
        <h2 id="estado" className="font-display text-sh-block text-headline">
          {t("Status")}
        </h2>
        <div className="flex flex-wrap items-center gap-3">
          <StatusBadge value={c.status} map={ESTADO_DE_COMPROBANTE} />
          {c.reason_label && <span className="text-sm text-body">{c.reason_label}</span>}
        </div>
        {c.rejection && <p className="text-sm text-status-danger-fg">{c.rejection}</p>}
        {plazo && <p className="text-sm text-body">{plazo}</p>}
        {c.missing.length > 0 && <p className="text-sm text-body">{t("Missing: {missing}.", { missing: nombresDeFaltantes(c.missing) })}</p>}
        {c.delivery && (
          <p className="flex flex-wrap items-center gap-2 text-sm text-body">
            {t("Sending to customer:")} <StatusBadge value={c.delivery.state} map={ENTREGA_DE_COMPROBANTE} />
            {c.delivery.error_label && <span>{c.delivery.error_label}</span>}
            {c.delivery.delivered_at && <span>· {formatDateTime(c.delivery.delivered_at, zona)}</span>}
          </p>
        )}
        {puedeEscribir ? (
          <AccionesDeComprobante id={c.id} acciones={c.actions} faltantes={c.missing} cliente={c.customer_name ?? t("the customer")} />
        ) : (
          <p className="text-sm text-text-soft">{t("You have read access: actions are done by someone with write permission.")}</p>
        )}
      </section>

      <section aria-labelledby="venta" className="rounded-lg border border-border-soft bg-surface px-5 py-4">
        <h2 id="venta" className="pb-2 font-display text-sh-block text-headline">
          {t("Sale")}
        </h2>
        <p className="pb-2 text-sm text-body">
          {c.order_number ? t("Order {order_number} · {dateTime}", { order_number: c.order_number, dateTime: formatDateTime(c.issued_at ?? c.created_at, zona) }) : formatDateTime(c.issued_at ?? c.created_at, zona)}
        </p>
        <ul>
          {c.lines.map((linea, i) => (
            <li key={i} className="flex items-center justify-between gap-4 border-t border-border-soft py-2 text-sm first:border-t-0">
              <span className="min-w-0 text-headline">
                {linea.description} <span className="text-text-soft">× {Number(linea.quantity)}</span>
              </span>
              <span className="tabular-nums">{formatMoney(Number(linea.line_total), moneda)}</span>
            </li>
          ))}
        </ul>
        <dl className="mt-2 flex flex-col gap-1 border-t border-border-soft pt-2 text-sm">
          <div className="flex justify-between">
            <dt className="text-body">Subtotal</dt>
            <dd className="tabular-nums">{formatMoney(Number(c.subtotal), moneda)}</dd>
          </div>
          {Number(c.discount) > 0 && (
            <div className="flex justify-between">
              <dt className="text-body">{t("Discount")}</dt>
              <dd className="tabular-nums">−{formatMoney(Number(c.discount), moneda)}</dd>
            </div>
          )}
          <div className="flex justify-between">
            <dt className="text-body">{t("Taxes")}</dt>
            <dd className="tabular-nums">{formatMoney(Number(c.tax), moneda)}</dd>
          </div>
          <div className="flex justify-between font-medium text-headline">
            <dt>Total</dt>
            <dd className="tabular-nums">{formatMoney(Number(c.total), moneda)}</dd>
          </div>
        </dl>
      </section>

      <section aria-labelledby="cliente" className="rounded-lg border border-border-soft bg-surface px-5 py-4">
        <h2 id="cliente" className="pb-2 font-display text-sh-block text-headline">
          {t("Customer details")}
        </h2>
        <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
          {CAMPOS_DEL_CLIENTE.map((campo) => (
            <div key={campo.clave} className="flex min-w-0 flex-col">
              <dt className="text-xs text-text-soft">{campo.etiqueta}</dt>
              <dd className="break-words text-headline">{valorDelCampo(campo, c.customer_data[campo.clave])}</dd>
            </div>
          ))}
        </dl>
      </section>
    </ListPage>
  );
}
