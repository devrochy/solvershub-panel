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
import { puedeEscribirEn } from "@/lib/permisos-servidor";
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
import { t as texto } from "@/lib/i18n";

export function generateMetadata() {
  return { title: texto("Inventory") };
}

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
  const [lista, resumen, opciones, moneda, puedeEditar] = await Promise.all([
    apiFetch<Pagina<InmuebleResumen>>(`${BASE}/inmuebles${queryDe(filtros)}`),
    apiFetch<ResumenInventario>(`${BASE}/inmuebles/resumen`),
    apiFetch<OpcionesInventario>(`${BASE}/opciones`),
    getBusinessCurrency(),
    puedeEscribirEn("pack_inmobiliario:inventario"),
  ]);

  const acciones = puedeEditar && (
    <>
      <Button asChild variant="outline">
        <Link href="/real-estate/inventory/import">
          <Upload className="h-4 w-4" aria-hidden /> {texto("Import")}
        </Link>
      </Button>
      <Button asChild>
        <Link href="/real-estate/inventory/new">
          <Plus className="h-4 w-4" aria-hidden /> {texto("New property")}
        </Link>
      </Button>
    </>
  );
  const header = (
    <PageHeader title={texto("Inventory")} description={texto("The properties the assistant can search and show.")} actions={acciones} />
  );
  if (!lista.ok) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        <ErrorDeCarga titulo={texto("We couldn't load the inventory")} detalle={lista.error} />
      </div>
    );
  }
  const { items, total, page, has_more } = lista.data;
  const porEstado = resumen.ok ? resumen.data.por_estado : {};
  const hayFiltros = Boolean(filtros.q || filtros.operacion || filtros.estado || filtros.tipo || filtros.sin_ubicacion);

  const columns: Column<InmuebleResumen>[] = [
    {
      key: "inmueble",
      header: texto("Property"),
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
              {i.habitaciones != null ? texto("{codigo} · {etiqueta} · {barrio_texto} · {habitaciones} bd.", { codigo: i.codigo, etiqueta: etiqueta(i.tipo), barrio_texto: i.barrio_texto || texto("No neighborhood"), habitaciones: i.habitaciones }) : `${i.codigo} · ${etiqueta(i.tipo)} · ${i.barrio_texto || texto("No neighborhood")}`}
            </span>
          </div>
        </div>
      ),
    },
    { key: "operacion", header: texto("Operations"), cell: (i) => <span className="text-body">{OPERACIONES[i.operacion] ?? i.operacion}</span> },
    {
      key: "precio",
      header: texto("Price"),
      align: "right",
      cell: (i) => (
        <span className="font-medium tabular-nums text-headline">{precioEnPalabras(i, (n) => formatMoney(n, moneda))}</span>
      ),
    },
    {
      key: "ubicacion",
      header: texto("Location"),
      cell: (i) =>
        i.ubicacion_confirmada ? (
          <Badge variant="success">{texto("Confirmed||confirmada")}</Badge>
        ) : (
          <Badge variant="warning">{i.tiene_ubicacion ? texto("Unconfirmed") : texto("No pin")}</Badge>
        ),
    },
    {
      key: "estado",
      header: texto("Status"),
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
        <KpiTile label={texto("Properties")} value={formatNumber(resumen.ok ? resumen.data.total : total)} />
        <KpiTile label={texto("Published||publicados")} value={formatNumber(porEstado.publicado ?? 0)} />
        <KpiTile label={texto("Draft||en")} value={formatNumber(porEstado.borrador ?? 0)} />
        <KpiTile
          label={texto("No confirmed location")}
          value={formatNumber(resumen.ok ? resumen.data.sin_ubicacion : 0)}
          href={`/real-estate/inventory${queryDe({ sin_ubicacion: true })}`}
          hint={texto("Confirm it with the pin on the property page")}
        />
      </div>

      <form method="get" className="flex flex-wrap items-end gap-3" aria-label={texto("Inventory filters")}>
        <label className="flex min-w-48 flex-1 flex-col gap-1 text-xs text-text-soft">
          {texto("Search")}
          <Input name="q" defaultValue={filtros.q} placeholder={texto("Code, title or neighborhood")} />
        </label>
        <label className="flex flex-col gap-1 text-xs text-text-soft">
          {texto("Operations")}
          <Select name="operacion" defaultValue={filtros.operacion}>
            <option value="">{texto("All||todas")}</option>
            {Object.entries(OPERACIONES).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </Select>
        </label>
        <label className="flex flex-col gap-1 text-xs text-text-soft">
          {texto("Status")}
          <Select name="estado" defaultValue={filtros.estado}>
            <option value="">{texto("All (except retired)")}</option>
            {Object.entries(ESTADOS).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </Select>
        </label>
        <label className="flex flex-col gap-1 text-xs text-text-soft">
          {texto("Type")}
          <Select name="tipo" defaultValue={filtros.tipo}>
            <option value="">{texto("All")}</option>
            {(opciones.ok ? opciones.data.tipos : []).map((t) => (
              <option key={t} value={t}>
                {etiqueta(t)}
              </option>
            ))}
          </Select>
        </label>
        <label className="flex items-center gap-2 pb-2 text-sm text-body">
          <input type="checkbox" name="sin_ubicacion" value="true" defaultChecked={filtros.sin_ubicacion} />
          {texto("No confirmed location")}
        </label>
        <Button type="submit" variant="outline">
          {texto("Filter")}
        </Button>
        {hayFiltros && (
          <Button asChild variant="ghost">
            <Link href="/real-estate/inventory">{texto("Remove filters")}</Link>
          </Button>
        )}
      </form>

      <DataTable
        columns={columns}
        rows={items}
        getRowKey={(i) => i.id}
        getRowHref={(i) => `/real-estate/inventory/${i.id}`}
        getRowLabel={(i) => texto("Open {codigo}", { codigo: i.codigo })}
        serverPaginated
        emptyTitle={hayFiltros ? texto("No properties with that filter") : texto("You don't have any properties yet")}
        emptyDescription={
          hayFiltros ? texto("Try another search or remove the filters.") : !puedeEditar ? "" : texto("Create the first one or import the ones you already have in Excel or CSV.")
        }
        caption={texto("Inventory properties")}
      />
      <Pagination
        page={page}
        hasMore={has_more}
        total={total}
        label={texto("properties")}
        singular={texto("property")}
        makeHref={(p) => `/real-estate/inventory${queryDe({ ...filtros, page: p })}`}
      />
    </div>
  );
}
