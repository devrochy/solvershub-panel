import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { SinAcceso } from "@/components/shell/guardia-de-seccion";
import { PageHeader } from "@/components/ui/page-header";
import { apiFetch } from "@/lib/api/server";
import type { components } from "@/lib/api/schema";
import { WhatsappWizard } from "./_components/whatsapp-wizard";
import { t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Connect WhatsApp") };
}

type Estado = components["schemas"]["WizardState"];
type Sesion = components["schemas"]["WizardSessionOut"];

export default async function ConectarWhatsappPage() {
  const [res, sesionRes] = await Promise.all([
    apiFetch<Estado>("/admin/meta/wizard"),
    // En qué paso quedó el alta con Facebook (sin efectos): para reanudarla.
    apiFetch<Sesion | null>("/admin/meta/wizard/session?environment=production"),
  ]);
  // Un permiso que falta no es una falla de conexión.
  if (!res.ok && res.status === 403) return <SinAcceso destino={null} />;
  if (!res.ok) {
    return <ErrorDeCarga titulo={t("Couldn't prepare the WhatsApp connection")} detalle={res.error} />;
  }
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t("Connect WhatsApp")}
        description={t("Connect your business's number so your agent can serve customers on WhatsApp.")}
      />
      <WhatsappWizard estado={res.data} sesion={sesionRes.ok ? (sesionRes.data ?? null) : null} />
    </div>
  );
}
