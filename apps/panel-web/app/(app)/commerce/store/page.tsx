import { notFound } from "next/navigation";

import { CrearTienda } from "@/app/(app)/commerce/store/_components/crear";
import { EditorDeTienda } from "@/app/(app)/commerce/store/_components/editor";
import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { PageHeader } from "@/components/ui/page-header";
import { apiFetch, getBusinessTimezone } from "@/lib/api/server";
import type { Me } from "@/lib/api/types";
import { AvisoAlSalir } from "@/lib/cambios-sin-guardar";
import type { Tienda, Versiones } from "@/lib/tienda";
import type { Ajustes } from "@/lib/tienda-ajustes";
import type { Generaciones } from "@/lib/tienda-ia";
import { t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Store") };
}

/** Tienda virtual (HU-TDA-11): su estado, el editor de la versión sin publicar y las publicaciones anteriores. */
export default async function PaginaTienda() {
  const [tienda, me, zona] = await Promise.all([apiFetch<Tienda>("/pack/commerce/tienda"), apiFetch<Me>("/admin/me"), getBusinessTimezone()]);
  if (tienda.ok && !tienda.data.enabled) notFound();
  const cabecera = (
    <PageHeader title={t("Store")} description={t("A page with your products, your brand and your shopping cart. Products and prices come from Sales.")} helpSection="ventas" />
  );
  if (!tienda.ok) {
    return (
      <div className="flex flex-col gap-6">
        {cabecera}
        <ErrorDeCarga titulo={t("We couldn't load the store")} detalle={tienda.error} />
      </div>
    );
  }
  const puedeEditar = me.ok && (me.data.role === "master" || me.data.permissions?.pack_commerce === "write");
  // Si no responde, la página sigue igual, sin la parte de la IA.
  const generaciones = puedeEditar ? await apiFetch<Generaciones>("/pack/commerce/tienda/generaciones") : null;
  const ia = generaciones?.ok ? generaciones.data : null;
  if (tienda.data.status === "sin_crear") {
    return (
      <div className="flex flex-col gap-6">
        {cabecera}
        <CrearTienda nombre={me.ok ? (me.data.tenant?.name ?? "") : ""} puedeEditar={puedeEditar} incluida={tienda.data.included_in_plan} conIA={!!ia} />
      </div>
    );
  }
  const [versiones, ajustes] = await Promise.all([
    apiFetch<Versiones>("/pack/commerce/tienda/versiones?publicadas=true&limit=20"),
    ia ? apiFetch<Ajustes>("/pack/commerce/tienda/ajustes") : null,
  ]);
  return (
    <div className="flex flex-col gap-6">
      {cabecera}
      <AvisoAlSalir>
        <EditorDeTienda inicial={tienda.data} versiones={versiones.ok ? versiones.data : null} generaciones={ia} ajustes={ajustes?.ok ? ajustes.data : null} puedeEditar={puedeEditar} zona={zona} />
      </AvisoAlSalir>
    </div>
  );
}
