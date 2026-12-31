import Link from "next/link";

import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { Badge } from "@/components/ui/badge";
import { DataTable, type Column } from "@/components/ui/data-table";
import { PageHeader } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { apiFetch, getBusinessTimezone } from "@/lib/api/server";
import { formatDateTime } from "@/lib/format";
import { BASE, ESTADOS_CAPTACION, OPERACIONES, etiqueta, type CaptacionResumen, type Pagina } from "@/lib/inmobiliario";
import { localizedList, t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Listing intakes") };
}

const FILTROS = localizedList(() => [
  { value: "por_validar", label: t("To validate") },
  { value: "aprobada", label: t("Approved||aprobadas") },
  { value: "rechazada", label: t("Rejected||rechazadas") },
]);

/** Captaciones por validar (HU-INMO-11): lo que ofrecen los propietarios, para aprobar o rechazar. */
export default async function CaptacionesPage({
  searchParams,
}: {
  searchParams: Promise<{ estado?: string; page?: string }>;
}) {
  const sp = await searchParams;
  const estado = FILTROS.some((f) => f.value === sp.estado) ? (sp.estado as string) : "por_validar";
  const page = Math.max(1, Number(sp.page) || 1);
  const [lista, zona] = await Promise.all([
    apiFetch<Pagina<CaptacionResumen>>(`${BASE}/captaciones?estado=${estado}&page=${page}`),
    getBusinessTimezone(),
  ]);
  const header = (
    <PageHeader
      title={t("Listing intakes")}
      description={t("Properties offered by owners. Check the location, photos and possible duplicates before approving.")}
    />
  );
  if (!lista.ok) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        <ErrorDeCarga titulo={t("We couldn't load the listing intakes")} detalle={lista.error} />
      </div>
    );
  }
  const columns: Column<CaptacionResumen>[] = [
    {
      key: "inmueble",
      header: t("Offered property"),
      cell: (c) => {
        const d = c.datos as Record<string, string | number | null | undefined>;
        return (
          <div className="flex min-w-0 flex-col">
            <span className="truncate font-medium text-headline">
              {t("{etiqueta} for {OPERACIONES}", { etiqueta: etiqueta(String(d.tipo ?? t("Property"))), OPERACIONES: OPERACIONES[String(d.operacion)]?.toLowerCase() ?? t("offer") })}
            </span>
            <span className="truncate text-xs text-text-soft">
              {t("{barrio_texto} · {length} photos · {canal}", { barrio_texto: String(d.barrio_texto ?? t("No neighborhood")), length: c.fotos.length, canal: c.canal })}
            </span>
          </div>
        );
      },
    },
    { key: "fecha", header: t("Received||recibida"), cell: (c) => <span className="text-body">{formatDateTime(c.created_at, zona)}</span> },
    {
      key: "estado",
      header: t("Status"),
      cell: (c) => (
        <Badge variant={ESTADOS_CAPTACION[c.estado]?.tono ?? "neutral"}>{ESTADOS_CAPTACION[c.estado]?.label ?? c.estado}</Badge>
      ),
    },
  ];
  return (
    <div className="flex flex-col gap-6">
      {header}
      <nav aria-label={t("Listing intake status")} className="flex gap-2">
        {FILTROS.map((f) => (
          <Link
            key={f.value}
            href={`/real-estate/listings-intake?estado=${f.value}`}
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
        getRowHref={(c) => `/real-estate/listings-intake/${c.id}`}
        getRowLabel={(c) => t("Open listing intake from {dateTime}", { dateTime: formatDateTime(c.created_at, zona) })}
        serverPaginated
        emptyTitle={estado === "por_validar" ? t("No listing intakes to validate") : t("No listing intakes with that status")}
        emptyDescription={t("When an owner offers a property, it will appear here for you to review.")}
        caption={t("Listing intakes")}
      />
      <Pagination
        page={page}
        hasMore={lista.data.has_more}
        total={lista.data.total}
        label={t("listing intakes")}
        singular={t("listing intake")}
        makeHref={(p) => `/real-estate/listings-intake?estado=${estado}&page=${p}`}
      />
    </div>
  );
}
