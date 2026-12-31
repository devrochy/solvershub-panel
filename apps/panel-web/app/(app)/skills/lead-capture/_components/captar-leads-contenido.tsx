import { AutomatizacionesDelAjuste } from "@/components/domain/automatizaciones-del-ajuste";
import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { JsonSchemaForm } from "@/components/domain/json-schema-form";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { apiFetch } from "@/lib/api/server";
import type { CaptarLeadsConfigResponse } from "@/lib/api/types";
import { t } from "@/lib/i18n";

export const DESCRIPCION_CAPTAR_LEADS =
  () => t("Your page's form and the follow-up notices for your leads. It works with any agent that has Lead capture, even if you don't sell products.");

type Resultado = Awaited<ReturnType<typeof apiFetch<CaptarLeadsConfigResponse>>>;

/** Lo que se pide al backend: la página y el cajón de Configuración leen lo mismo. */
export function pedirConfigCaptarLeads(): Promise<Resultado> {
  return apiFetch<CaptarLeadsConfigResponse>("/admin/captar-leads/config");
}

/** Estado del formulario del intake (para la cabecera de la página); `null` si no se pudo leer. */
export function intakeActivo(res: Resultado): boolean | null {
  return res.ok ? Boolean((res.data.values as Record<string, unknown>).lead_intake_enabled) : null;
}

export function EstadoCaptarLeads({ activo }: { activo: boolean }) {
  return <Badge variant={activo ? "success" : "neutral"}>{activo ? t("Form on") : t("Form off")}</Badge>;
}

/**
 * Captar leads (HU-AOS-70, ADR-0193 §6): no es un pack, así que no sale en la lista de habilidades; su config vive
 * en el core. Activar el intake, el secreto del formulario, la llave de Turnstile y el cupo, y los avisos de seguimiento.
 * Sin cabecera: la pone la página o el cajón que lo muestra.
 */
export function CaptarLeadsContenido({
  res,
  puedeEditarAutomatizaciones = false,
}: {
  res: Resultado;
  /** ¿Escribe en Automatizaciones? Sin ello, el cajón de seguimiento de leads se ve sin controles. */
  puedeEditarAutomatizaciones?: boolean;
}) {
  if (!res.ok) return <ErrorDeCarga titulo={t("We couldn't load the Lead capture settings")} detalle={res.error} />;
  const config = res.data;
  return (
    <>
      {!config.configured && (
        <p className="text-sm text-body">{t("You haven't saved these settings yet: you're seeing the default values.")}</p>
      )}
      {/* HU-CFG-19: «Recordatorios de seguimiento» y «Seguimiento de leads» viven aquí, no en Ventas ni en Configuración. */}
      <AutomatizacionesDelAjuste ajuste="captar_leads" titulo={t("Lead follow-up")} puedeEditar={puedeEditarAutomatizaciones} />
      <Card>
        <CardContent className="pt-5">
          <JsonSchemaForm
            resourcePath="/api/lead-capture/config"
            schema={config.schema}
            initialValues={config.values}
            configuredSecrets={config.configured_secrets}
            submitLabel={t("Save")}
          />
        </CardContent>
      </Card>
    </>
  );
}
