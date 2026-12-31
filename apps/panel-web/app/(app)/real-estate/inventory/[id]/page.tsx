import { notFound } from "next/navigation";

import { Badge } from "@/components/ui/badge";
import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { PageHeader } from "@/components/ui/page-header";
import { FormularioInmueble } from "@/app/(app)/real-estate/inventory/_components/formulario-inmueble";
import { CambiarEstado } from "@/app/(app)/real-estate/inventory/[id]/_components/estado";
import { Fotos } from "@/app/(app)/real-estate/inventory/[id]/_components/fotos";
import { Ubicacion } from "@/app/(app)/real-estate/inventory/[id]/_components/ubicacion";
import { apiFetch } from "@/lib/api/server";
import { BASE, ESTADOS, etiqueta, type InmuebleDetalle, type OpcionesInventario } from "@/lib/inmobiliario";
import { t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Property") };
}

/** Ficha de un inmueble (HU-INMO-11): datos, estado, ubicación con pin y fotos. */
export default async function FichaInmueblePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [inmueble, opciones] = await Promise.all([
    apiFetch<InmuebleDetalle>(`${BASE}/inmuebles/${id}`),
    apiFetch<OpcionesInventario>(`${BASE}/opciones`),
  ]);
  if (!inmueble.ok && inmueble.status === 404) notFound();
  if (!inmueble.ok || !opciones.ok) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title={t("Property")} />
        <ErrorDeCarga titulo={t("We couldn't load the property")} detalle={inmueble.ok ? undefined : inmueble.error} />
      </div>
    );
  }
  const i = inmueble.data;
  const e = ESTADOS[i.estado_comercial];
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title={i.titulo || `${etiqueta(i.tipo)} ${i.codigo}`}
        description={`${i.codigo} · ${i.barrio_texto || t("No neighborhood")}`}
        despuesDelTitulo={<Badge variant={e?.tono ?? "neutral"}>{e?.label ?? i.estado_comercial}</Badge>}
        breadcrumbs={[
          { label: t("Real estate") },
          { label: t("Inventory"), href: "/real-estate/inventory" },
          { label: i.codigo },
        ]}
        actions={<CambiarEstado inmueble={i} />}
      />
      <FormularioInmueble inmueble={i} opciones={opciones.data} />
      <Ubicacion inmueble={i} />
      <Fotos inmueble={i} />
    </div>
  );
}
