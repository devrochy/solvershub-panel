import Link from "next/link";
import { Plus, Upload } from "lucide-react";

import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Input } from "@/components/ui/input";
import { KpiTile } from "@/components/ui/kpi-tile";
import { PageHeader } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { Select } from "@/components/ui/select";
import { apiFetch, getBusinessCurrency } from "@/lib/api/server";
import { formatMoney, formatNumber } from "@/lib/format";
import {
  BASE,
  ESTADOS,
  OPERACIONES,
  etiqueta,
  precioEnPalabras,
  queryDe,
  type FiltrosInventario,
  type InmuebleResumen,
  type OpcionesInventario,
  type Pagina,
  type ResumenInventario,
} from "@/lib/inmobiliario";

export const metadata = { title: "Inventario" };

const uno = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

/**
 * Inventario de la inmobiliaria (HU-INMO-11): tabla con filtros, indicadores por estado y acceso a la ficha, al
 * alta y a la importación desde Excel o CSV.
 */
export default async function InventarioPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const filtros: FiltrosInventario = {
    q: uno(sp.q).trim(),
    operacion: uno(sp.operacion),
    estado: uno(sp.estado),
    tipo: uno(sp.tipo),
    sin_ubicacion: uno(sp.sin_ubicacion) === "true",
    page: Math.max(1, Number(uno(sp.page)) || 1),
  };
  const [lista, resumen, opciones, moneda] = await Promise.all([
    apiFetch<Pagina<InmuebleResumen>>(`${BASE}/inmuebles${queryDe(filtros)}`),
    apiFetch<ResumenInventario>(`${BASE}/inmuebles/resumen`),
    apiFetch<OpcionesInventario>(`${BASE}/opciones`),
    getBusinessCurrency(),
  ]);

  const acciones = (
    <>
      <Button asChild variant="outline">
        <Link href="/inmobiliario/inventario/importar">
          <Upload className="h-4 w-4" aria-hidden /> Importar
        </Link>
      </Button>
      <Button asChild>
        <Link href="/inmobiliario/inventario/nuevo">
          <Plus className="h-4 w-4" aria-hidden /> Nuevo inmueble
        </Link>
      </Button>
    </>
  );
  const header = (
    <PageHeader title="Inventario" description="Los inmuebles que el asistente puede buscar y mostrar." actions={acciones} />
  );
  if (!lista.ok) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        <ErrorDeCarga titulo="No pudimos cargar el inventario" detalle={lista.error} />
      </div>
    );
  }
  const { items, total, page, has_more } = lista.data;
  const porEstado = resumen.ok ? resumen.data.por_estado : {};
  const hayFiltros = Boolean(filtros.q || filtros.operacion || filtros.estado || filtros.tipo || filtros.sin_ubicacion);

  const columns: Column<InmuebleResumen>[] = [
    {
      key: "inmueble",
      header: "Inmueble",
      cell: (i) => (
        <div className="flex min-w-0 items-center gap-3">
          {i.portada_url ? (
            // eslint-disable-next-line @next/next/no-img-element -- URL firmada del servidor de archivos
            <img src={i.portada_url} alt="" className="h-10 w-14 shrink-0 rounded object-cover" />
          ) : (
            <span className="h-10 w-14 shrink-0 rounded bg-surface-muted" aria-hidden />
          )}
          <div className="flex min-w-0 flex-col">
            <span className="truncate font-medium text-headline">{i.titulo || `${etiqueta(i.tipo)} ${i.codigo}`}</span>
            <span className="truncate text-xs text-text-soft">
              {i.codigo} · {etiqueta(i.tipo)} · {i.barrio_texto || "Sin barrio"}
              {i.habitaciones != null ? ` · ${i.habitaciones} hab.` : ""}
            </span>
          </div>
        </div>
      ),
    },
    { key: "operacion", header: "Operación", cell: (i) => <span className="text-body">{OPERACIONES[i.operacion] ?? i.operacion}</span> },
    {
      key: "precio",
      header: "Precio",
      align: "right",
      cell: (i) => (
        <span className="font-medium tabular-nums text-headline">{precioEnPalabras(i, (n) => formatMoney(n, moneda))}</span>
      ),
    },
    {
      key: "ubicacion",
      header: "Ubicación",
      cell: (i) =>
        i.ubicacion_confirmada ? (
          <Badge variant="success">Confirmada</Badge>
        ) : (
          <Badge variant="warning">{i.tiene_ubicacion ? "Sin confirmar" : "Sin pin"}</Badge>
        ),
    },
    {
      key: "estado",
      header: "Estado",
      cell: (i) => (
        <Badge variant={ESTADOS[i.estado_comercial]?.tono ?? "neutral"}>
          {ESTADOS[i.estado_comercial]?.label ?? i.estado_comercial}
        </Badge>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      {header}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <KpiTile label="Inmuebles" value={formatNumber(resumen.ok ? resumen.data.total : total)} />
        <KpiTile label="Publicados" value={formatNumber(porEstado.publicado ?? 0)} />
        <KpiTile label="En borrador" value={formatNumber(porEstado.borrador ?? 0)} />
        <KpiTile
          label="Sin ubicación confirmada"
          value={formatNumber(resumen.ok ? resumen.data.sin_ubicacion : 0)}
          href={`/inmobiliario/inventario${queryDe({ sin_ubicacion: true })}`}
          hint="Confírmala con el pin en la ficha"
        />
      </div>

      <form method="get" className="flex flex-wrap items-end gap-3" aria-label="Filtros del inventario">
        <label className="flex min-w-48 flex-1 flex-col gap-1 text-xs text-text-soft">
          Buscar
          <Input name="q" defaultValue={filtros.q} placeholder="Código, título o barrio" />
        </label>
        <label className="flex flex-col gap-1 text-xs text-text-soft">
          Operación
          <Select name="operacion" defaultValue={filtros.operacion}>
            <option value="">Todas</option>
            {Object.entries(OPERACIONES).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </Select>
        </label>
        <label className="flex flex-col gap-1 text-xs text-text-soft">
          Estado
          <Select name="estado" defaultValue={filtros.estado}>
            <option value="">Todos (sin retirados)</option>
            {Object.entries(ESTADOS).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </Select>
        </label>
        <label className="flex flex-col gap-1 text-xs text-text-soft">
          Tipo
          <Select name="tipo" defaultValue={filtros.tipo}>
            <option value="">Todos</option>
            {(opciones.ok ? opciones.data.tipos : []).map((t) => (
              <option key={t} value={t}>
                {etiqueta(t)}
              </option>
            ))}
          </Select>
        </label>
        <label className="flex items-center gap-2 pb-2 text-sm text-body">
          <input type="checkbox" name="sin_ubicacion" value="true" defaultChecked={filtros.sin_ubicacion} />
          Sin ubicación confirmada
        </label>
        <Button type="submit" variant="outline">
          Filtrar
        </Button>
        {hayFiltros && (
          <Button asChild variant="ghost">
            <Link href="/inmobiliario/inventario">Quitar filtros</Link>
          </Button>
        )}
      </form>

      <DataTable
        columns={columns}
        rows={items}
        getRowKey={(i) => i.id}
        getRowHref={(i) => `/inmobiliario/inventario/${i.id}`}
        getRowLabel={(i) => `Abrir ${i.codigo}`}
        serverPaginated
        emptyTitle={hayFiltros ? "No hay inmuebles con ese filtro" : "Aún no tienes inmuebles"}
        emptyDescription={
          hayFiltros ? "Prueba con otra búsqueda o quita los filtros." : "Crea el primero o importa los que ya tienes en Excel o CSV."
        }
        caption="Inmuebles del inventario"
      />
      <Pagination
        page={page}
        hasMore={has_more}
        total={total}
        label="inmuebles"
        singular="inmueble"
        makeHref={(p) => `/inmobiliario/inventario${queryDe({ ...filtros, page: p })}`}
      />
    </div>
  );
}
