import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { PageHeader } from "@/components/ui/page-header";
import { apiFetch } from "@/lib/api/server";
import { BASE, type InmuebleResumen, type Pagina } from "@/lib/inmobiliario";
import type { components } from "@/lib/api/schema";

import { FormularioContrato } from "./formulario";

export const metadata = { title: "Nuevo contrato" };

type LeadRow = components["schemas"]["LeadRow"];

/** Alta de un contrato de arriendo en borrador (HU-INMO-23). El arrendatario se busca por nombre o teléfono (`?q=`). */
export default async function NuevoContratoPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const sp = await searchParams;
  const q = (sp.q ?? "").trim();
  const [inmuebles, clientes] = await Promise.all([
    apiFetch<Pagina<InmuebleResumen>>(`${BASE}/inmuebles?operacion=arriendo`),
    q ? apiFetch<Pagina<LeadRow>>(`/admin/leads?q=${encodeURIComponent(q)}&page_size=10`) : null,
  ]);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Nuevo contrato"
        description="Nace en borrador. Al marcarlo vigente se crea el cobro mensual del canon."
        breadcrumbs={[{ label: "Inmobiliaria" }, { label: "Contratos", href: "/inmobiliario/contratos" }, { label: "Nuevo" }]}
      />
      {inmuebles.ok ? (
        <FormularioContrato
          inmuebles={inmuebles.data.items.map((i) => ({ id: i.id, etiqueta: `${i.codigo}${i.titulo ? ` · ${i.titulo}` : ""}` }))}
          q={q}
          clientes={clientes && clientes.ok ? clientes.data.items.map((c) => ({ id: c.id, nombre: c.cliente })) : []}
          errorClientes={clientes && !clientes.ok ? clientes.error : undefined}
        />
      ) : (
        <ErrorDeCarga titulo="No pudimos cargar los inmuebles" detalle={inmuebles.error} />
      )}
    </div>
  );
}
