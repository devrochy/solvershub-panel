import { notFound } from "next/navigation";

import { estadoDeHabilidad } from "@/lib/estado-de-habilidad";
import { PluginActions } from "@/app/(app)/skills/_components/plugin-actions";
import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { JsonSchemaForm } from "@/components/domain/json-schema-form";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { apiFetch } from "@/lib/api/server";
import type { Me, PluginConfigResponse, PluginSummary, ValidacionesDeModulo } from "@/lib/api/types";
import { AJUSTES_POR_MODULO, esquemaCurado } from "@/lib/ajustes-de-modulo";
import { AutomatizacionesDelAjuste } from "@/components/domain/automatizaciones-del-ajuste";
import { puedeEditarAutomatizaciones } from "@/lib/automatizaciones";
import { puedeEditarConfiguracion } from "@/lib/configuracion-secciones";
import { ValidacionesDelModulo } from "@/components/domain/validaciones-del-modulo";
import { t } from "@/lib/i18n";

/**
 * Ajustes de una habilidad (CFG-07): se titula con su nombre visible y su estado en palabras; el reintento de su salud vive aquí. Una habilidad sin ajustes lo dice en vez de romper la pantalla.
 */
/** La descripción del pack a veces cita la decisión interna: «… (ADR-0083)». */
const sinReferencias = (texto: string | null | undefined) => texto?.replace(/\s*\((?:ADR|HU|SPEC)-[^)]*\)/g, "") || undefined;

export default async function PluginConfigPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const modulo = AJUSTES_POR_MODULO[id];
  const [res, listaRes, validacionesRes, meRes] = await Promise.all([
    apiFetch<PluginConfigResponse>(`/admin/plugins/${id}/config`),
    apiFetch<PluginSummary[]>("/admin/plugins"),
    modulo?.conValidaciones ? apiFetch<ValidacionesDeModulo>("/admin/settings/guardrails") : Promise.resolve(null),
    apiFetch<Me>("/admin/me"),
  ]);
  if (!res.ok && res.status === 404) notFound();
  const resumen = listaRes.ok ? listaRes.data.find((p) => p.id === id) : undefined;
  const nombre = resumen?.display_name || resumen?.name || (res.ok ? res.data.name : id);

  if (!res.ok) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title={nombre} />
        <ErrorDeCarga titulo={t("We couldn't load this skill's settings")} detalle={res.error} />
      </div>
    );
  }
  const config = res.data;
  // Sin saber el permiso (falló /admin/me) no se bloquea nada: el backend rechaza igual lo que no se puede.
  const puedeEditar = meRes.ok ? puedeEditarConfiguracion(meRes.data) : true;
  const validaciones = validacionesRes?.ok ? validacionesRes.data.guardrails.filter((v) => v.plugin_id === id) : [];
  const esquema = esquemaCurado(id, config.schema);
  const estado = resumen ? estadoDeHabilidad(resumen) : null;
  const propiedades = (esquema as { properties?: Record<string, unknown> } | undefined)?.properties;
  const conAjustes = Boolean(propiedades && Object.keys(propiedades).length > 0);

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <PageHeader
        title={nombre}
        description={sinReferencias(config.description ?? resumen?.description)}
        actions={estado ? <Badge variant={estado.tono}>{estado.etiqueta}</Badge> : undefined}
      />

      {resumen && (
        <PluginActions
          pluginId={id}
          enabled={resumen.enabled_for_tenant}
          hasError={Boolean(resumen.error_message || resumen.tenant_health_error)}
        />
      )}

      {/* HU-CFG-19: las automatizaciones de este módulo, en un cajón; sin ninguna visible no aparece. */}
      <AutomatizacionesDelAjuste ajuste={id} puedeEditar={meRes.ok && puedeEditarAutomatizaciones(meRes.data)} />

      {validaciones.length > 0 && <ValidacionesDelModulo pluginId={id} validaciones={validaciones} puedeEditar={puedeEditar} />}

      <Card>
        {conAjustes ? (
          <CardContent className="pt-5">
            <JsonSchemaForm
              resourcePath={`/api/plugins/${id}`}
              schema={esquema}
              initialValues={config.values}
              configuredSecrets={config.configured_secrets}
              // Guardar los ajustes también la enciende (como antes, «Guardar y activar»).
              submitLabel={resumen?.enabled_for_tenant ? t("Save") : t("Save and turn on")}
            />
          </CardContent>
        ) : (
          <EmptyState title={t("This skill has no settings")} description={t("Works as is: you just turn it on or off from Skills.")} />
        )}
      </Card>
    </div>
  );
}
