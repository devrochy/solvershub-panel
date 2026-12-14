import { notFound } from "next/navigation";

import { Badge } from "@/components/ui/badge";
import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { PageHeader } from "@/components/ui/page-header";
import { FormularioInmueble } from "@/app/(app)/inmobiliario/inventario/_components/formulario-inmueble";
import { CambiarEstado } from "@/app/(app)/inmobiliario/inventario/[id]/_components/estado";
import { Fotos } from "@/app/(app)/inmobiliario/inventario/[id]/_components/fotos";
import { Ubicacion } from "@/app/(app)/inmobiliario/inventario/[id]/_components/ubicacion";
import { apiFetch } from "@/lib/api/server";
import { BASE, ESTADOS, etiqueta, type InmuebleDetalle, type OpcionesInventario } from "@/lib/inmobiliario";

export const metadata = { title: "Inmueble" };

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
        <PageHeader title="Inmueble" />
        <ErrorDeCarga titulo="No pudimos cargar el inmueble" detalle={inmueble.ok ? undefined : inmueble.error} />
      </div>
    );
  }
  const i = inmueble.data;
  const e = ESTADOS[i.estado_comercial];
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title={i.titulo || `${etiqueta(i.tipo)} ${i.codigo}`}
        description={`${i.codigo} · ${i.barrio_texto || "Sin barrio"}`}
        despuesDelTitulo={<Badge variant={e?.tono ?? "neutral"}>{e?.label ?? i.estado_comercial}</Badge>}
        breadcrumbs={[
          { label: "Inmobiliaria" },
          { label: "Inventario", href: "/inmobiliario/inventario" },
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
