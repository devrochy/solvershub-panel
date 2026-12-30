import { notFound } from "next/navigation";

import { CrearTienda } from "@/app/(app)/comercio/tienda/_components/crear";
import { EditorDeTienda } from "@/app/(app)/comercio/tienda/_components/editor";
import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { PageHeader } from "@/components/ui/page-header";
import { apiFetch, getBusinessTimezone } from "@/lib/api/server";
import type { Me } from "@/lib/api/types";
import { AvisoAlSalir } from "@/lib/cambios-sin-guardar";
import type { Tienda, Versiones } from "@/lib/tienda";

export const metadata = { title: "Tienda" };

/** Tienda virtual (HU-TDA-11): su estado, el editor de la versión sin publicar y las publicaciones anteriores. */
export default async function PaginaTienda() {
  const [tienda, me, zona] = await Promise.all([apiFetch<Tienda>("/pack/commerce/tienda"), apiFetch<Me>("/admin/me"), getBusinessTimezone()]);
  if (tienda.ok && !tienda.data.enabled) notFound();
  const cabecera = (
    <PageHeader title="Tienda" description="Una página con tus productos, tu marca y tu carrito de compra. Los productos y precios salen de Ventas." helpSection="ventas" />
  );
  if (!tienda.ok) {
    return (
      <div className="flex flex-col gap-6">
        {cabecera}
        <ErrorDeCarga titulo="No pudimos cargar la tienda" detalle={tienda.error} />
      </div>
    );
  }
  const puedeEditar = me.ok && (me.data.role === "master" || me.data.permissions?.pack_commerce === "write");
  if (tienda.data.status === "sin_crear") {
    return (
      <div className="flex flex-col gap-6">
        {cabecera}
        <CrearTienda nombre={me.ok ? (me.data.tenant?.name ?? "") : ""} puedeEditar={puedeEditar} incluida={tienda.data.included_in_plan} />
      </div>
    );
  }
  const versiones = await apiFetch<Versiones>("/pack/commerce/tienda/versiones?publicadas=true&limit=20");
  return (
    <div className="flex flex-col gap-6">
      {cabecera}
      <AvisoAlSalir>
        <EditorDeTienda inicial={tienda.data} versiones={versiones.ok ? versiones.data : null} puedeEditar={puedeEditar} zona={zona} />
      </AvisoAlSalir>
    </div>
  );
}
