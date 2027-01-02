import Link from "next/link";
import { Plus } from "lucide-react";

import {
  EditorDePromocion,
  InterruptorDePromocion,
  type Option,
  type Promotion,
} from "@/app/(app)/commerce/promotions/_components/editor-de-promocion";
import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { TablaResponsiva } from "@/components/domain/tabla-responsiva";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Column } from "@/components/ui/data-table";
import { PageHeader } from "@/components/ui/page-header";
import type { Aliado, ModulosComercio } from "@/lib/aliados";
import { apiFetch } from "@/lib/api/server";
import { puedeEscribirEn } from "@/lib/permisos-servidor";
import { estadoDePromo, promoEnPalabras, type NombresDeVentas } from "@/lib/ventas";
import { t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Promotions") };
}

const hrefPromocion = (id?: string) => (id ? `/commerce/promotions?promocion=${encodeURIComponent(id)}` : "/commerce/promotions");
const nombreDe = (p: Promotion) => String(p.rules.label ?? "").trim() || t("Unnamed promotion");

/**
 * Promociones (VEN-11/12): cada una como frase («19 % en Ropa · del 20 al 21 de nov.»), con un solo
 * estado y su interruptor; tocarla la abre en el editor. Primero las encendidas.
 */
export default async function PromotionsPage({ searchParams }: { searchParams: Promise<{ promocion?: string }> }) {
  const [sp, res, categoriasRes, productosRes, modulosRes, puedeEditar] = await Promise.all([
    searchParams,
    apiFetch<Promotion[]>("/pack/commerce/promotions"),
    apiFetch<Option[]>("/pack/commerce/categories"),
    apiFetch<Option[]>("/pack/commerce/products"),
    apiFetch<ModulosComercio>("/pack/commerce/modulos"),
    puedeEscribirEn("pack_commerce"),
  ]);
  // HU-CRM-03: `null` = aliados apagados en el negocio.
  const aliadosRes = modulosRes.ok && modulosRes.data.aliados ? await apiFetch<Aliado[]>("/pack/commerce/allies") : null;
  const aliados: Option[] | null = aliadosRes ? (aliadosRes.ok ? aliadosRes.data : []) : null;

  const header = (
    <PageHeader
      title={t("Promotions")}
      description={t("Discounts the assistant offers. If several apply to a cart, it uses the one with the biggest benefit.")}
      helpSection="ventas"
      actions={
        puedeEditar && <Button asChild variant="accent">
          <Link href={hrefPromocion("nueva")} scroll={false}>
            <Plus className="h-4 w-4" aria-hidden /> {t("New promotion")}
          </Link>
        </Button>
      }
    />
  );
  if (!res.ok) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        <ErrorDeCarga titulo={t("We couldn't load the promotions")} detalle={res.error} />
      </div>
    );
  }
  const categorias = categoriasRes.ok ? categoriasRes.data : [];
  const productos = productosRes.ok ? productosRes.data : [];
  const nombres: NombresDeVentas = {
    categorias: new Map(categorias.map((c) => [c.id, c.name])),
    productos: new Map(productos.map((p) => [p.id, p.name])),
    aliados: new Map((aliados ?? []).map((a) => [a.id, a.name])),
  };
  const promos = [...res.data].sort((a, b) => Number(b.active) - Number(a.active) || nombreDe(a).localeCompare(nombreDe(b), "es"));
  const abierta = !puedeEditar ? undefined : sp.promocion === "nueva" ? "nueva" : promos.find((p) => p.id === sp.promocion);

  const columns: Column<Promotion>[] = [
    {
      key: "promocion",
      header: t("Promotion"),
      cell: (p) => (
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="font-medium text-headline">{nombreDe(p)}</span>
          <span className="text-sm text-body">{promoEnPalabras(p, nombres)}</span>
        </div>
      ),
    },
    {
      key: "estado",
      header: t("Status"),
      cell: (p) => {
        const e = estadoDePromo(p);
        return <Badge variant={e.tono}>{e.label}</Badge>;
      },
    },
    {
      key: "encendida",
      header: <span className="sr-only">{t("On")}</span>,
      align: "right",
      className: "relative z-10 w-16",
      cell: (p) => (puedeEditar ? <InterruptorDePromocion key={`${p.id}-${p.active}`} id={p.id} nombre={nombreDe(p)} activa={p.active} /> : null),
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      {header}
      <TablaResponsiva
        etiqueta={t("Promotions")}
        caption={t("Promotions")}
        columns={columns}
        rows={promos}
        getRowKey={(p) => p.id}
        {...(puedeEditar
          ? { getRowHref: (p: Promotion) => hrefPromocion(p.id), getRowLabel: (p: Promotion) => t("Edit {nombreDe}", { nombreDe: nombreDe(p) }) }
          : {})}
        scrollAlAbrir={false}
        density="comfortable"
        emptyTitle={t("No promotions yet")}
        emptyDescription={!puedeEditar ? "" : t("Create one so the assistant offers discounts: by dates, by quantity or as a welcome.")}
        filaCelular={(p) => ({
          titulo: nombreDe(p),
          detalle: `${estadoDePromo(p).label} · ${promoEnPalabras(p, nombres)}`,
          ...(puedeEditar
            ? { href: hrefPromocion(p.id), accion: <InterruptorDePromocion key={`${p.id}-${p.active}`} id={p.id} nombre={nombreDe(p)} activa={p.active} /> }
            : {}),
        })}
      />
      {promos.length > 1 && (
        <p className="text-xs text-text-soft">{t("Promotions don't stack: the customer gets the one with the biggest benefit for their cart.")}</p>
      )}

      {abierta && (
        <EditorDePromocion
          key={abierta === "nueva" ? "nueva" : abierta.id}
          promocion={abierta === "nueva" ? undefined : abierta}
          categorias={categorias}
          productos={productos}
          aliados={aliados}
          nombres={nombres}
          alCerrar={hrefPromocion()}
        />
      )}
    </div>
  );
}
