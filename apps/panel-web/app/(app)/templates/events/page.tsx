import { MissingTemplatesBanner } from "@/components/domain/missing-templates-banner";
import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { PageHeader } from "@/components/ui/page-header";
import { apiFetch } from "@/lib/api/server";
import type { MessageTemplatesSettings } from "@/lib/api/types";

import { AvisosSinPlantillaPorConexion } from "../_components/avisos-sin-plantilla";
import { EventTemplatesEditor } from "./_components/event-templates-editor";
import { t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Event notices") };
}

export default async function PlantillasPorEventoPage() {
  const res = await apiFetch<MessageTemplatesSettings>("/admin/settings/message-templates");

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t("Event notices")}
        description={t("What the customer receives when something happens. Outside the 24-hour window it's only sent with a Meta-approved template.")}
        breadcrumbs={[{ label: t("Messages"), href: "/messages" }, { label: t("Event notices") }]}
      />
      <MissingTemplatesBanner enLaPagina="eventos" />
      <AvisosSinPlantillaPorConexion enlace />
      {res.ok ? <EventTemplatesEditor initial={res.data} /> : <ErrorDeCarga titulo={t("We couldn't load the notices")} detalle={res.error} />}
    </div>
  );
}
