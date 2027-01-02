import { PageHeader } from "@/components/ui/page-header";
import { apiFetch } from "@/lib/api/server";
import { puedeEditarAutomatizaciones } from "@/lib/automatizaciones";
import type { Me } from "@/lib/api/types";
import {
  CaptarLeadsContenido,
  DESCRIPCION_CAPTAR_LEADS,
  EstadoCaptarLeads,
  intakeActivo,
  pedirConfigCaptarLeads,
} from "./_components/captar-leads-contenido";
import { t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Lead capture") };
}

export default async function CaptarLeadsPage() {
  const [res, meRes] = await Promise.all([pedirConfigCaptarLeads(), apiFetch<Me>("/admin/me")]);
  const activo = intakeActivo(res);
  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <PageHeader
        title={t("Lead capture")}
        description={DESCRIPCION_CAPTAR_LEADS()}
        actions={activo === null ? undefined : <EstadoCaptarLeads activo={activo} />}
      />
      <CaptarLeadsContenido res={res} puedeEditarAutomatizaciones={meRes.ok && puedeEditarAutomatizaciones(meRes.data)} />
    </div>
  );
}
