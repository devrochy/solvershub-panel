import { PestanasDePlanes } from "@/app/(app)/suscripciones/planes/_components/pestanas-de-planes";
import { AccionesDePromocion } from "@/app/(app)/suscripciones/planes/promociones/_components/acciones-de-promocion";
import { EditorDePromocion, PromocionDialog } from "@/app/(app)/suscripciones/planes/promociones/_components/promocion-dialog";
import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { StatusBadge } from "@/components/domain/status-badge";
import { TablaResponsiva } from "@/components/domain/tabla-responsiva";
import { ListPage } from "@/components/templates/list-page";
import type { Column } from "@/components/ui/data-table";
import { apiFetch, getBusinessCurrency, getBusinessTimezone } from "@/lib/api/server";
import type { Me, PlanOut, PromocionOut } from "@/lib/api/types";
import { formatDate } from "@/lib/format";
import {
  PROMOCION_ESTADO,
  descuentoEnPalabras,
  estadoDePromocion,
  textoDeCupo,
  textoDePlanDePromocion,
} from "@/lib/promociones";
import { puedeAdministrar } from "@/lib/suscripciones-admin";

export const metadata = { title: "Promociones" };

/** `vigente_hasta` es exclusivo en el servidor: el dueño ve el último día en que todavía vale. */
function ultimoDia(hasta: string, zona: string): string {
  return formatDate(new Date(new Date(hasta).getTime() - 12 * 3600_000), zona);
}

function textoDeVigencia(p: Pick<PromocionOut, "vigente_desde" | "vigente_hasta">, zona: string): string {
  if (p.vigente_desde && p.vigente_hasta) return `${formatDate(p.vigente_desde, zona)} al ${ultimoDia(p.vigente_hasta, zona)}`;
  if (p.vigente_desde) return `Desde ${formatDate(p.vigente_desde, zona)}`;
  if (p.vigente_hasta) return `Hasta ${ultimoDia(p.vigente_hasta, zona)}`;
  return "Sin fecha final";
}

/**
 * Promociones (HU-SUB-34): descuentos que el cliente canjea con un código al inscribirse. Cada fila dice cuánto
 * descuenta, a qué plan aplica, hasta cuándo vale y cuántos canjes lleva; la fila abre su editor (`?promocion=`)
 * y pausar, ver canjes o eliminar van en «Más acciones». Quien solo puede leer ve la lista sin botones.
 */
export default async function PromocionesPage({ searchParams }: { searchParams: Promise<{ promocion?: string }> }) {
  const sp = await searchParams;
  const [res, planesRes, me, moneda, zona] = await Promise.all([
    apiFetch<PromocionOut[]>("/pack/pack_subscriptions/promociones"),
    apiFetch<PlanOut[]>("/pack/pack_subscriptions/planes?incluir_inactivos=true"),
    apiFetch<Me>("/admin/me"),
    getBusinessCurrency(),
    getBusinessTimezone(),
  ]);
  const puedeEscribir = me.ok && puedeAdministrar(me.data);
  const planes = planesRes.ok ? planesRes.data : [];
  const header = {
    title: "Planes",
    helpSection: "subscriptions",
    actions: puedeEscribir ? <PromocionDialog planes={planes} /> : undefined,
  };
  if (!res.ok) {
    return (
      <ListPage header={header}>
        <PestanasDePlanes actual="promociones" />
        <ErrorDeCarga titulo="No pudimos cargar las promociones" detalle={res.error} />
      </ListPage>
    );
  }
  const promociones = res.data;
  const elegida = puedeEscribir && sp.promocion ? promociones.find((p) => p.id === sp.promocion) : undefined;
  const editarHref = (p: PromocionOut) => `/suscripciones/planes/promociones?promocion=${p.id}`;

  const columns: Column<PromocionOut>[] = [
    {
      key: "promocion",
      header: "Promoción",
      cell: (p) => (
        <div className="flex min-w-0 flex-col">
          <span className="font-medium text-headline">{p.etiqueta}</span>
          {p.codigo && <span className="text-xs text-text-soft">Código: {p.codigo}</span>}
        </div>
      ),
    },
    { key: "descuento", header: "Descuento", cell: (p) => descuentoEnPalabras(p, moneda) },
    { key: "plan", header: "Aplica a", cell: (p) => textoDePlanDePromocion(p, planes) },
    { key: "vigencia", header: "Vigencia", cell: (p) => <span className="whitespace-nowrap">{textoDeVigencia(p, zona)}</span> },
    { key: "cupo", header: "Canjes", cell: (p) => <span className="whitespace-nowrap tabular-nums">{textoDeCupo(p)}</span> },
    {
      key: "estado",
      header: "Estado",
      cell: (p) => (
        <span className="whitespace-nowrap">
          <StatusBadge value={estadoDePromocion(p)} map={PROMOCION_ESTADO} />
        </span>
      ),
    },
    ...(puedeEscribir
      ? [
          {
            key: "acciones",
            header: <span className="sr-only">Acciones</span>,
            align: "right" as const,
            cell: (p: PromocionOut) => (
              <div className="relative z-10 flex justify-end">
                <AccionesDePromocion promocion={p} moneda={moneda} zona={zona} />
              </div>
            ),
          },
        ]
      : []),
  ];

  return (
    <ListPage header={header}>
      <PestanasDePlanes actual="promociones" />
      <TablaResponsiva
        etiqueta="Promociones de planes"
        columns={columns}
        rows={promociones}
        getRowKey={(p) => p.id}
        getRowHref={puedeEscribir ? editarHref : undefined}
        getRowLabel={(p) => `Editar ${p.etiqueta}`}
        scrollAlAbrir={false}
        filaCelular={(p) => ({
          titulo: p.etiqueta,
          detalle: `${descuentoEnPalabras(p, moneda)} · ${textoDeCupo(p)}${p.activa ? "" : " · en pausa"}`,
          accion: puedeEscribir ? <AccionesDePromocion promocion={p} moneda={moneda} zona={zona} /> : undefined,
          href: puedeEscribir ? editarHref(p) : undefined,
        })}
        emptyTitle="Todavía no tienes promociones"
        emptyDescription={
          puedeEscribir
            ? "Crea una para darle a tus clientes un descuento con un código al inscribirse."
            : "Quien administra el negocio puede crear la primera."
        }
        emptyAction={puedeEscribir ? <PromocionDialog planes={planes} /> : undefined}
        caption="Promociones de planes"
      />
      {elegida && <EditorDePromocion promocion={elegida} planes={planes} />}
    </ListPage>
  );
}
