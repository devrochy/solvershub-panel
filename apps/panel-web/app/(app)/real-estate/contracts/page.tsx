import Link from "next/link";

import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { DataTable, type Column } from "@/components/ui/data-table";
import { PageHeader } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { apiFetch } from "@/lib/api/server";
import { puedeEscribirEn } from "@/lib/permisos-servidor";
import { formatCop } from "@/lib/format";
import { BASE, ESTADOS_CONTRATO, ESTADOS_COBRO, type ContratoResumen, type Pagina } from "@/lib/inmobiliario";
import { localizedList, t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Contracts") };
}

const FILTROS = localizedList(() => [
  { value: "vigente", label: t("In force") },
  { value: "borrador", label: t("Drafts") },
  { value: "terminado", label: t("Ended") },
]);

/** Contratos de arriendo (HU-INMO-23): el registro y el estado del cobro del canon. */
export default async function ContratosPage({
  searchParams,
}: {
  searchParams: Promise<{ estado?: string; page?: string }>;
}) {
  const sp = await searchParams;
  const estado = FILTROS.some((f) => f.value === sp.estado) ? (sp.estado as string) : "vigente";
  const page = Math.max(1, Number(sp.page) || 1);
  const [lista, puedeEditar] = await Promise.all([
    apiFetch<Pagina<ContratoResumen>>(`${BASE}/contratos?estado=${estado}&page=${page}`),
    puedeEscribirEn("pack_inmobiliario:contratos"),
  ]);
  const header = (
    <PageHeader
      title={t("Contracts")}
      description={t("Lease contracts and the rent collection for each one.")}
      actions={
        puedeEditar && <Link href="/real-estate/contracts/new" className={buttonVariants()}>
          {t("New contract")}
        </Link>
      }
    />
  );
  if (!lista.ok) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        <ErrorDeCarga titulo={t("We couldn't load the contracts")} detalle={lista.error} />
      </div>
    );
  }
  const columns: Column<ContratoResumen>[] = [
    {
      key: "canon",
      header: t("Rent||canon"),
      cell: (c) => (
        <div className="flex min-w-0 flex-col">
          <span className="font-medium text-headline">{t("{cop}/month", { cop: formatCop(Number(c.canon)) })}</span>
          <span className="text-xs text-text-soft">{t("Pays on day {dia_pago} · from {fecha_inicio}", { dia_pago: c.dia_pago, fecha_inicio: c.fecha_inicio })}</span>
        </div>
      ),
    },
    {
      key: "estado",
      header: t("Status"),
      cell: (c) => <Badge variant={ESTADOS_CONTRATO[c.estado]?.tono ?? "neutral"}>{ESTADOS_CONTRATO[c.estado]?.label ?? c.estado}</Badge>,
    },
    {
      key: "cobro",
      header: t("Charge"),
      cell: (c) => <Badge variant={ESTADOS_COBRO[c.estado_cobro]?.tono ?? "neutral"}>{ESTADOS_COBRO[c.estado_cobro]?.label ?? c.estado_cobro}</Badge>,
    },
  ];
  return (
    <div className="flex flex-col gap-6">
      {header}
      <nav aria-label={t("Contract status")} className="flex gap-2">
        {FILTROS.map((f) => (
          <Link
            key={f.value}
            href={`/real-estate/contracts?estado=${f.value}`}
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
        getRowHref={(c) => `/real-estate/contracts/${c.id}`}
        getRowLabel={(c) => t("Open {cop} contract", { cop: formatCop(Number(c.canon)) })}
        serverPaginated
        emptyTitle={t("No contracts with that status")}
        emptyDescription={puedeEditar ? t("Create a contract to start collecting rent.") : ""}
        caption={t("Contracts")}
      />
      <Pagination
        page={page}
        hasMore={lista.data.has_more}
        total={lista.data.total}
        label={t("contracts")}
        singular={t("contract")}
        makeHref={(p) => `/real-estate/contracts?estado=${estado}&page=${p}`}
      />
    </div>
  );
}
