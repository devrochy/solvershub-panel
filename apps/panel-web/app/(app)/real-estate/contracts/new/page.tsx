import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { SinAcceso } from "@/components/shell/guardia-de-seccion";
import { PageHeader } from "@/components/ui/page-header";
import { apiFetch } from "@/lib/api/server";
import { puedeEscribirEn } from "@/lib/permisos-servidor";
import { BASE, type InmuebleResumen, type Pagina } from "@/lib/inmobiliario";
import type { components } from "@/lib/api/schema";

import { FormularioContrato } from "./formulario";
import { t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("New contract") };
}

type LeadRow = components["schemas"]["LeadRow"];

/** Alta de un contrato de arriendo en borrador (HU-INMO-23). El arrendatario se busca por nombre o teléfono (`?q=`). */
export default async function NuevoContratoPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  if (!(await puedeEscribirEn("pack_inmobiliario:contratos"))) return <SinAcceso destino={null} />;
  const sp = await searchParams;
  const q = (sp.q ?? "").trim();
  const [inmuebles, clientes] = await Promise.all([
    apiFetch<Pagina<InmuebleResumen>>(`${BASE}/inmuebles?operacion=arriendo`),
    q ? apiFetch<Pagina<LeadRow>>(`/admin/leads?q=${encodeURIComponent(q)}&page_size=10`) : null,
  ]);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t("New contract")}
        description={t("It starts as a draft. Marking it as in force creates the monthly rent charge.")}
        breadcrumbs={[{ label: t("Real estate") }, { label: t("Contracts"), href: "/real-estate/contracts" }, { label: t("New") }]}
      />
      {inmuebles.ok ? (
        <FormularioContrato
          inmuebles={inmuebles.data.items.map((i) => ({ id: i.id, etiqueta: `${i.codigo}${i.titulo ? ` · ${i.titulo}` : ""}` }))}
          q={q}
          clientes={clientes && clientes.ok ? clientes.data.items.map((c) => ({ id: c.id, nombre: c.cliente })) : []}
          errorClientes={clientes && !clientes.ok ? clientes.error : undefined}
        />
      ) : (
        <ErrorDeCarga titulo={t("We couldn't load the properties")} detalle={inmuebles.error} />
      )}
    </div>
  );
}
