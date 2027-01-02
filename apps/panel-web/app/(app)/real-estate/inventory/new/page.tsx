import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { SinAcceso } from "@/components/shell/guardia-de-seccion";
import { PageHeader } from "@/components/ui/page-header";
import { FormularioInmueble } from "@/app/(app)/real-estate/inventory/_components/formulario-inmueble";
import { apiFetch } from "@/lib/api/server";
import { puedeEscribirEn } from "@/lib/permisos-servidor";
import { BASE, type OpcionesInventario } from "@/lib/inmobiliario";
import { t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("New property") };
}

export default async function NuevoInmueblePage() {
  if (!(await puedeEscribirEn("pack_inmobiliario:inventario"))) return <SinAcceso destino={null} />;
  const opciones = await apiFetch<OpcionesInventario>(`${BASE}/opciones`);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t("New property")}
        description={t("It starts as a draft. Then you place the pin, upload the photos and publish it.")}
        breadcrumbs={[{ label: t("Real estate") }, { label: t("Inventory"), href: "/real-estate/inventory" }, { label: t("New") }]}
      />
      {opciones.ok ? (
        <FormularioInmueble opciones={opciones.data} />
      ) : (
        <ErrorDeCarga titulo={t("We couldn't load the options")} detalle={opciones.error} />
      )}
    </div>
  );
}
