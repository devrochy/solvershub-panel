import { PageHeader } from "@/components/ui/page-header";
import {
  CaptarLeadsContenido,
  DESCRIPCION_CAPTAR_LEADS,
  EstadoCaptarLeads,
  intakeActivo,
  pedirConfigCaptarLeads,
} from "./_components/captar-leads-contenido";

export const metadata = { title: "Captar leads" };

export default async function CaptarLeadsPage() {
  const res = await pedirConfigCaptarLeads();
  const activo = intakeActivo(res);
  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <PageHeader
        title="Captar leads"
        description={DESCRIPCION_CAPTAR_LEADS}
        actions={activo === null ? undefined : <EstadoCaptarLeads activo={activo} />}
      />
      <CaptarLeadsContenido res={res} />
    </div>
  );
}
