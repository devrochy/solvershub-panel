import Link from "next/link";

import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { DataTable, type Column } from "@/components/ui/data-table";
import { PageHeader } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { apiFetch } from "@/lib/api/server";
import { formatCop } from "@/lib/format";
import { BASE, ESTADOS_CONTRATO, ESTADOS_COBRO, type ContratoResumen, type Pagina } from "@/lib/inmobiliario";

export const metadata = { title: "Contratos" };

const FILTROS = [
  { value: "vigente", label: "Vigentes" },
  { value: "borrador", label: "Borradores" },
  { value: "terminado", label: "Terminados" },
];

/** Contratos de arriendo (HU-INMO-23): el registro y el estado del cobro del canon. */
export default async function ContratosPage({
  searchParams,
}: {
  searchParams: Promise<{ estado?: string; page?: string }>;
}) {
  const sp = await searchParams;
  const estado = FILTROS.some((f) => f.value === sp.estado) ? (sp.estado as string) : "vigente";
  const page = Math.max(1, Number(sp.page) || 1);
  const lista = await apiFetch<Pagina<ContratoResumen>>(`${BASE}/contratos?estado=${estado}&page=${page}`);
  const header = (
    <PageHeader
      title="Contratos"
      description="Contratos de arriendo y el cobro del canon de cada uno."
      actions={
        <Link href="/inmobiliario/contratos/nuevo" className={buttonVariants()}>
          Nuevo contrato
        </Link>
      }
    />
  );
  if (!lista.ok) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        <ErrorDeCarga titulo="No pudimos cargar los contratos" detalle={lista.error} />
      </div>
    );
  }
  const columns: Column<ContratoResumen>[] = [
    {
      key: "canon",
      header: "Canon",
      cell: (c) => (
        <div className="flex min-w-0 flex-col">
          <span className="font-medium text-headline">{formatCop(Number(c.canon))}/mes</span>
          <span className="text-xs text-text-soft">Paga el día {c.dia_pago} · desde {c.fecha_inicio}</span>
        </div>
      ),
    },
    {
      key: "estado",
      header: "Estado",
      cell: (c) => <Badge variant={ESTADOS_CONTRATO[c.estado]?.tono ?? "neutral"}>{ESTADOS_CONTRATO[c.estado]?.label ?? c.estado}</Badge>,
    },
    {
      key: "cobro",
      header: "Cobro",
      cell: (c) => <Badge variant={ESTADOS_COBRO[c.estado_cobro]?.tono ?? "neutral"}>{ESTADOS_COBRO[c.estado_cobro]?.label ?? c.estado_cobro}</Badge>,
    },
  ];
  return (
    <div className="flex flex-col gap-6">
      {header}
      <nav aria-label="Estado de los contratos" className="flex gap-2">
        {FILTROS.map((f) => (
          <Link
            key={f.value}
            href={`/inmobiliario/contratos?estado=${f.value}`}
            aria-current={f.value === estado ? "page" : undefined}
            className={
              f.value === estado
                ? "rounded-md bg-surface-muted px-3 py-1.5 text-sm font-medium text-headline"
                : "rounded-md px-3 py-1.5 text-sm text-text-soft hover:text-headline"
            }
          >
            {f.label}
          </Link>
        ))}
      </nav>
      <DataTable
        columns={columns}
        rows={lista.data.items}
        getRowKey={(c) => c.id}
        getRowHref={(c) => `/inmobiliario/contratos/${c.id}`}
        getRowLabel={(c) => `Abrir contrato de ${formatCop(Number(c.canon))}`}
        serverPaginated
        emptyTitle="No hay contratos con ese estado"
        emptyDescription="Crea un contrato para empezar a cobrar el canon."
        caption="Contratos"
      />
      <Pagination
        page={page}
        hasMore={lista.data.has_more}
        total={lista.data.total}
        label="contratos"
        singular="contrato"
        makeHref={(p) => `/inmobiliario/contratos?estado=${estado}&page=${p}`}
      />
    </div>
  );
}
