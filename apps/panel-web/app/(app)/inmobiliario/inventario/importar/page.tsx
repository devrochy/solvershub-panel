import { PageHeader } from "@/components/ui/page-header";
import { Importador } from "@/app/(app)/inmobiliario/inventario/importar/importador";

export const metadata = { title: "Importar inmuebles" };

export default function ImportarInmueblesPage() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Importar inmuebles"
        description="Sube el archivo de Excel o CSV que ya tienes. Primero ves qué pasaría; nada se guarda hasta que confirmes."
        breadcrumbs={[{ label: "Inmobiliaria" }, { label: "Inventario", href: "/inmobiliario/inventario" }, { label: "Importar" }]}
      />
      <Importador />
    </div>
  );
}
