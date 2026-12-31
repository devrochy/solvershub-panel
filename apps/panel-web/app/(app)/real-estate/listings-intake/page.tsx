import Link from "next/link";

import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { Badge } from "@/components/ui/badge";
import { DataTable, type Column } from "@/components/ui/data-table";
import { PageHeader } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { apiFetch, getBusinessTimezone } from "@/lib/api/server";
import { formatDateTime } from "@/lib/format";
import { BASE, ESTADOS_CAPTACION, OPERACIONES, etiqueta, type CaptacionResumen, type Pagina } from "@/lib/inmobiliario";

export const metadata = { title: "Captaciones" };

const FILTROS = [
  { value: "por_validar", label: "Por validar" },
  { value: "aprobada", label: "Aprobadas" },
  { value: "rechazada", label: "Rechazadas" },
];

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
      title="Captaciones"
      description="Inmuebles que ofrecen los propietarios. Revisa la ubicación, las fotos y los posibles duplicados antes de aprobar."
    />
  );
  if (!lista.ok) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        <ErrorDeCarga titulo="No pudimos cargar las captaciones" detalle={lista.error} />
      </div>
    );
  }
  const columns: Column<CaptacionResumen>[] = [
    {
      key: "inmueble",
      header: "Inmueble ofrecido",
      cell: (c) => {
        const d = c.datos as Record<string, string | number | null | undefined>;
        return (
          <div className="flex min-w-0 flex-col">
            <span className="truncate font-medium text-headline">
              {etiqueta(String(d.tipo ?? "Inmueble"))} en {OPERACIONES[String(d.operacion)]?.toLowerCase() ?? "oferta"}
            </span>
            <span className="truncate text-xs text-text-soft">
              {String(d.barrio_texto ?? "Sin barrio")} · {c.fotos.length} fotos · {c.canal}
            </span>
          </div>
        );
      },
    },
    { key: "fecha", header: "Recibida", cell: (c) => <span className="text-body">{formatDateTime(c.created_at, zona)}</span> },
    {
      key: "estado",
      header: "Estado",
      cell: (c) => (
        <Badge variant={ESTADOS_CAPTACION[c.estado]?.tono ?? "neutral"}>{ESTADOS_CAPTACION[c.estado]?.label ?? c.estado}</Badge>
      ),
    },
  ];
  return (
    <div className="flex flex-col gap-6">
      {header}
      <nav aria-label="Estado de las captaciones" className="flex gap-2">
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
        getRowLabel={(c) => `Abrir captación del ${formatDateTime(c.created_at, zona)}`}
        serverPaginated
        emptyTitle={estado === "por_validar" ? "No hay captaciones por validar" : "No hay captaciones con ese estado"}
        emptyDescription="Cuando un propietario ofrezca un inmueble, aparecerá aquí para que lo revises."
        caption="Captaciones"
      />
      <Pagination
        page={page}
        hasMore={lista.data.has_more}
        total={lista.data.total}
        label="captaciones"
        singular="captación"
        makeHref={(p) => `/real-estate/listings-intake?estado=${estado}&page=${p}`}
      />
    </div>
  );
}
