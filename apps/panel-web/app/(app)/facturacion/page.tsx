import Link from "next/link";

import { FiltrosDeBandeja } from "@/app/(app)/facturacion/_components/filtros";
import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { StatusBadge } from "@/components/domain/status-badge";
import { TablaResponsiva } from "@/components/domain/tabla-responsiva";
import { ListPage } from "@/components/templates/list-page";
import { Button } from "@/components/ui/button";
import type { Column } from "@/components/ui/data-table";
import { Pagination } from "@/components/ui/pagination";
import { apiFetch, getBusinessTimezone } from "@/lib/api/server";
import type { Me } from "@/lib/api/types";
import {
  ESTADO_DE_COMPROBANTE,
  POR_PAGINA,
  consultaDeBandeja,
  esPropietarioOMaster,
  puedeActuar,
  type Comprobante,
  type FiltrosDeBandeja as Filtros,
  type ListaDeComprobantes,
} from "@/lib/facturacion";
import { formatDate, formatMoney } from "@/lib/format";

export const metadata = { title: "Facturación" };

function numeroDe(c: Comprobante): string {
  return c.number ?? (c.order_number ? `Pedido ${c.order_number}` : "Sin número");
}

/** Bandeja de facturación (HU-FAC-05): lo que necesita a una persona va primero; cada fila abre su detalle. */
export default async function FacturacionPage({ searchParams }: { searchParams: Promise<Filtros> }) {
  const sp = await searchParams;
  const qs = consultaDeBandeja(sp);
  const [res, me, zona] = await Promise.all([
    apiFetch<ListaDeComprobantes>(`/pack/invoicing/invoices?${qs.toString()}`),
    apiFetch<Me>("/admin/me"),
    getBusinessTimezone(),
  ]);
  const cabecera = {
    title: "Facturación",
    description: "Comprobantes y facturas de tus ventas: apruébalos, complétalos y descárgalos.",
    helpSection: "facturacion",
    actions:
      me.ok && esPropietarioOMaster(me.data) ? (
        <Button asChild variant="outline">
          <Link href="/facturacion/configuracion">Configuración</Link>
        </Button>
      ) : undefined,
  };
  if (!res.ok) {
    return (
      <ListPage header={cabecera}>
        <ErrorDeCarga titulo="No pudimos cargar los comprobantes" detalle={res.error} />
      </ListPage>
    );
  }
  const { items, total, counts } = res.data;
  const pagina = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);
  const porRevisar =
    (counts.pendiente_aprobacion ?? 0) + (counts.esperando_datos ?? 0) + (counts.requiere_revision ?? 0) + (counts.rechazada ?? 0);

  const columns: Column<Comprobante>[] = [
    {
      key: "cliente",
      header: "Cliente",
      cell: (c) => (
        <div className="flex min-w-0 flex-col">
          <span className="truncate font-medium text-headline">{c.customer_name ?? "Sin nombre"}</span>
          <span className="truncate text-xs text-text-soft">
            {c.document_label} · {numeroDe(c)}
          </span>
        </div>
      ),
    },
    {
      key: "estado",
      header: "Estado",
      cell: (c) => (
        <div className="flex flex-col items-start gap-1">
          <StatusBadge value={c.status} map={ESTADO_DE_COMPROBANTE} />
          {c.reason_label && <span className="text-xs text-text-soft">{c.reason_label}</span>}
        </div>
      ),
    },
    { key: "entrega", header: "Envío", cell: (c) => <span className="text-sm text-body">{c.delivery?.label ?? "—"}</span> },
    {
      key: "total",
      header: "Total",
      align: "right",
      cell: (c) => <span className="tabular-nums">{formatMoney(Number(c.total), c.currency)}</span>,
    },
    { key: "fecha", header: "Fecha", cell: (c) => formatDate(c.issued_at ?? c.created_at, zona) },
  ];

  const hayFiltros = Boolean(sp.status || sp.q || sp.customer || sp.document_type || sp.date_from || sp.date_to);

  return (
    <ListPage header={cabecera} filters={<FiltrosDeBandeja conteos={counts} puedeExportar={me.ok && puedeActuar(me.data)} />}>
      {porRevisar > 0 && !sp.status && (
        <p className="text-sm text-body">
          {porRevisar === 1 ? "1 comprobante necesita tu atención." : `${porRevisar} comprobantes necesitan tu atención.`}
        </p>
      )}
      <TablaResponsiva
        etiqueta="Comprobantes"
        columns={columns}
        rows={items}
        getRowKey={(c) => c.id}
        getRowHref={(c) => `/facturacion/${c.id}`}
        getRowLabel={(c) => `Abrir el comprobante de ${c.customer_name ?? "la venta"}`}
        filaCelular={(c) => ({
          titulo: c.customer_name ?? "Sin nombre",
          detalle: (
            <>
              {c.document_label} · {numeroDe(c)} · <StatusBadge value={c.status} map={ESTADO_DE_COMPROBANTE} />
            </>
          ),
          fin: formatMoney(Number(c.total), c.currency),
          href: `/facturacion/${c.id}`,
        })}
        emptyTitle={hayFiltros ? "Nada con esos filtros" : "Aún no hay comprobantes"}
        emptyDescription={
          hayFiltros ? "Prueba con otro estado o quita algún filtro." : "Cuando se pague un pedido, su comprobante aparecerá aquí."
        }
        caption="Comprobantes"
        serverPaginated
      />
      <Pagination
        page={pagina}
        hasMore={pagina * POR_PAGINA < total}
        total={total}
        label="comprobantes"
        singular="comprobante"
        makeHref={(target) => {
          const next = new URLSearchParams(qs);
          next.delete("limit");
          next.delete("offset");
          next.set("page", String(target));
          return `/facturacion?${next.toString()}`;
        }}
      />
    </ListPage>
  );
}
