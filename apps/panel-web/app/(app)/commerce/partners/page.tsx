import Link from "next/link";
import { notFound } from "next/navigation";
import { Plus } from "lucide-react";

import { AccionesDeAliado, EditorDeAliado } from "@/app/(app)/commerce/partners/_components/ally-dialog";
import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { TablaResponsiva } from "@/components/domain/tabla-responsiva";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Column } from "@/components/ui/data-table";
import { PageHeader } from "@/components/ui/page-header";
import { type Aliado, type ModulosComercio } from "@/lib/aliados";
import { apiFetch } from "@/lib/api/server";
import { puedeEscribirEn } from "@/lib/permisos-servidor";
import { cuantosProductos, hrefAliado } from "@/lib/ventas";
import { t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Partners") };
}

const estadoDe = (a: Aliado) =>
  a.active ? { label: t("Active||activo"), tono: "success" as const } : { label: t("Paused||pausado"), tono: "neutral" as const };

/**
 * Aliados (VEN-14): una fila por proveedor con su contacto, cuántos productos vende y su estado en
 * palabras; tocarla lo edita y «Más acciones» guarda eliminar.
 */
export default async function AlliesPage({ searchParams }: { searchParams: Promise<{ aliado?: string }> }) {
  // Con los aliados apagados para el negocio, la sección no existe (HU-CRM-03).
  const modulos = await apiFetch<ModulosComercio>("/pack/commerce/modulos");
  if (!modulos.ok || !modulos.data.aliados) notFound();

  const [sp, res, puedeEditar] = await Promise.all([
    searchParams,
    apiFetch<Aliado[]>("/pack/commerce/allies"),
    puedeEscribirEn("pack_commerce"),
  ]);
  const header = (
    <PageHeader
      title={t("Partners")}
      description={t("Suppliers whose products you sell. Assign them on each product or in the file, and use them to limit promotions.")}
      helpSection="ventas"
      actions={
        puedeEditar && <Button asChild variant="accent">
          <Link href={hrefAliado("nuevo")} scroll={false}>
            <Plus className="h-4 w-4" aria-hidden /> {t("New partner")}
          </Link>
        </Button>
      }
    />
  );
  if (!res.ok) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        <ErrorDeCarga titulo={t("We couldn't load the partners")} detalle={res.error} />
      </div>
    );
  }
  const abierto = !puedeEditar ? undefined : sp.aliado === "nuevo" ? "nuevo" : res.data.find((a) => a.id === sp.aliado);

  const columns: Column<Aliado>[] = [
    {
      key: "aliado",
      header: t("Partner"),
      cell: (a) => (
        <div className="flex min-w-0 flex-col">
          <span className="truncate font-medium text-headline">{a.name}</span>
          {a.contact_info.contacto && <span className="truncate text-xs text-text-soft">{a.contact_info.contacto}</span>}
        </div>
      ),
    },
    {
      key: "contacto",
      header: t("Contact"),
      cell: (a) => {
        const c = a.contact_info;
        if (!c.telefono && !c.email) return <span className="text-text-soft">{t("No phone or email")}</span>;
        return (
          <div className="flex flex-col text-sm text-body">
            {c.telefono && <span>{c.telefono}</span>}
            {c.email && <span className="truncate">{c.email}</span>}
          </div>
        );
      },
    },
    {
      key: "productos",
      header: t("Products"),
      className: "relative z-10",
      cell: (a) =>
        a.products > 0 ? (
          <Link href={`/commerce/products?aliado=${a.id}`} className="text-link hover:underline">
            {cuantosProductos(a.products)}
          </Link>
        ) : (
          <span className="text-text-soft">{t("No products")}</span>
        ),
    },
    {
      key: "estado",
      header: t("Status"),
      cell: (a) => {
        const e = estadoDe(a);
        return <Badge variant={e.tono}>{e.label}</Badge>;
      },
    },
    {
      key: "acciones",
      header: <span className="sr-only">{t("Actions")}</span>,
      align: "right",
      className: "relative z-10 w-12",
      cell: (a) => (puedeEditar ? <AccionesDeAliado aliado={a} /> : null),
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      {header}
      <TablaResponsiva
        etiqueta={t("Partners")}
        caption={t("Partners")}
        columns={columns}
        rows={res.data}
        getRowKey={(a) => a.id}
        {...(puedeEditar
          ? { getRowHref: (a: Aliado) => hrefAliado(a.id), getRowLabel: (a: Aliado) => t("Edit {name}", { name: a.name }) }
          : {})}
        scrollAlAbrir={false}
        emptyTitle={t("No partners yet")}
        emptyDescription={puedeEditar ? t("Create the first one and assign it its products.") : ""}
        filaCelular={(a) => ({
          titulo: a.name,
          detalle: [estadoDe(a).label, cuantosProductos(a.products), a.contact_info.telefono].filter(Boolean).join(" · "),
          ...(puedeEditar ? { href: hrefAliado(a.id), accion: <AccionesDeAliado aliado={a} /> } : {}),
        })}
      />
      {abierto && <EditorDeAliado key={abierto === "nuevo" ? "nuevo" : abierto.id} aliado={abierto === "nuevo" ? undefined : abierto} alCerrar="/commerce/partners" />}
    </div>
  );
}
