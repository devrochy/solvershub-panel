import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { PageHeader } from "@/components/ui/page-header";
import { FormularioInmueble } from "@/app/(app)/inmobiliario/inventario/_components/formulario-inmueble";
import { apiFetch } from "@/lib/api/server";
import { BASE, type OpcionesInventario } from "@/lib/inmobiliario";

export const metadata = { title: "Nuevo inmueble" };

export default async function NuevoInmueblePage() {
  const opciones = await apiFetch<OpcionesInventario>(`${BASE}/opciones`);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Nuevo inmueble"
        description="Nace en borrador. Después pones el pin, subes las fotos y lo publicas."
        breadcrumbs={[{ label: "Inmobiliaria" }, { label: "Inventario", href: "/inmobiliario/inventario" }, { label: "Nuevo" }]}
      />
      {opciones.ok ? (
        <FormularioInmueble opciones={opciones.data} />
      ) : (
        <ErrorDeCarga titulo="No pudimos cargar las opciones" detalle={opciones.error} />
      )}
    </div>
  );
}
