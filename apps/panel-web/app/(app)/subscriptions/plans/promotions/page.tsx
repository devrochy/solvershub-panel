import { PestanasDePlanes } from "@/app/(app)/subscriptions/plans/_components/pestanas-de-planes";
import { AccionesDePromocion } from "@/app/(app)/subscriptions/plans/promotions/_components/acciones-de-promocion";
import { EditorDePromocion, PromocionDialog } from "@/app/(app)/subscriptions/plans/promotions/_components/promocion-dialog";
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
import { t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Promotions") };
}

/** `vigente_hasta` es exclusivo en el servidor: el dueño ve el último día en que todavía vale. */
function ultimoDia(hasta: string, zona: string): string {
  return formatDate(new Date(new Date(hasta).getTime() - 12 * 3600_000), zona);
}

function textoDeVigencia(p: Pick<PromocionOut, "vigente_desde" | "vigente_hasta">, zona: string): string {
  if (p.vigente_desde && p.vigente_hasta) return t("{date} to {ultimoDia}", { date: formatDate(p.vigente_desde, zona), ultimoDia: ultimoDia(p.vigente_hasta, zona) });
  if (p.vigente_desde) return t("From {date}", { date: formatDate(p.vigente_desde, zona) });
  if (p.vigente_hasta) return t("Until {ultimoDia}", { ultimoDia: ultimoDia(p.vigente_hasta, zona) });
  return t("No end date||final");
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
    title: t("Plans"),
    helpSection: "subscriptions",
    actions: puedeEscribir ? <PromocionDialog planes={planes} /> : undefined,
  };
  if (!res.ok) {
    return (
      <ListPage header={header}>
        <PestanasDePlanes actual="promociones" />
        <ErrorDeCarga titulo={t("We couldn't load the promotions")} detalle={res.error} />
      </ListPage>
    );
  }
  const promociones = res.data;
  const elegida = puedeEscribir && sp.promocion ? promociones.find((p) => p.id === sp.promocion) : undefined;
  const editarHref = (p: PromocionOut) => `/subscriptions/plans/promotions?promocion=${p.id}`;

  const columns: Column<PromocionOut>[] = [
    {
      key: "promocion",
      header: t("Promotion"),
      cell: (p) => (
        <div className="flex min-w-0 flex-col">
          <span className="font-medium text-headline">{p.etiqueta}</span>
          {p.codigo && <span className="text-xs text-text-soft">{t("Code: {codigo}", { codigo: p.codigo })}</span>}
        </div>
      ),
    },
    { key: "descuento", header: t("Discount"), cell: (p) => descuentoEnPalabras(p, moneda) },
    { key: "plan", header: t("Applies to"), cell: (p) => textoDePlanDePromocion(p, planes) },
    { key: "vigencia", header: t("Validity"), cell: (p) => <span className="whitespace-nowrap">{textoDeVigencia(p, zona)}</span> },
    { key: "cupo", header: t("Redemptions"), cell: (p) => <span className="whitespace-nowrap tabular-nums">{textoDeCupo(p)}</span> },
    {
      key: "estado",
      header: t("Status"),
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
            header: <span className="sr-only">{t("Actions")}</span>,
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
        etiqueta={t("Plan promotions")}
        columns={columns}
        rows={promociones}
        getRowKey={(p) => p.id}
        getRowHref={puedeEscribir ? editarHref : undefined}
        getRowLabel={(p) => t("Edit {etiqueta}", { etiqueta: p.etiqueta })}
        scrollAlAbrir={false}
        filaCelular={(p) => ({
          titulo: p.etiqueta,
          detalle: p.activa ? `${descuentoEnPalabras(p, moneda)} · ${textoDeCupo(p)}` : t("{descuentoEnPalabras} · {textoDeCupo} · paused", { descuentoEnPalabras: descuentoEnPalabras(p, moneda), textoDeCupo: textoDeCupo(p) }),
          accion: puedeEscribir ? <AccionesDePromocion promocion={p} moneda={moneda} zona={zona} /> : undefined,
          href: puedeEscribir ? editarHref(p) : undefined,
        })}
        emptyTitle={t("You don't have any promotions yet")}
        emptyDescription={
          puedeEscribir
            ? t("Create one to give your customers a discount with a code when they sign up.")
            : t("Whoever manages the business can create the first one.||la-primera")
        }
        emptyAction={puedeEscribir ? <PromocionDialog planes={planes} /> : undefined}
        caption={t("Plan promotions")}
      />
      {elegida && <EditorDePromocion promocion={elegida} planes={planes} />}
    </ListPage>
  );
}
