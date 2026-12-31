import { SettingsTabs } from "@/app/(app)/settings/_components/settings-tabs";
import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { EstadoDeError } from "@/components/ui/estado-de-error";
import { PageHeader } from "@/components/ui/page-header";
import type { AvisoDatos } from "@/lib/aviso-datos";
import type { TiposDePago } from "@/lib/tipos-de-pago";
import { puedeEditarAutomatizaciones } from "@/lib/automatizaciones";
import { puedeEditarConfiguracion } from "@/lib/configuracion-secciones";
import { CaptarLeadsContenido, pedirConfigCaptarLeads } from "@/app/(app)/skills/lead-capture/_components/captar-leads-contenido";
import { FallidosContenido, pedirFallidos } from "@/app/(app)/dlq/_components/fallidos-contenido";
import { apiFetch } from "@/lib/api/server";
import { incluyeAvanzado } from "@/lib/nivel-ia";
import { hayQueElegirProveedor } from "@/lib/suscripciones";
import { funcionesDelPlanActual } from "@/lib/plan-limite";
import type {
  BajasSettings,
  CatalogoConfig,
  Me,
  SubscriptionProviderSettings,
  WawebPolitica,
  MediaSettings,
  PaymentAccount,
  PlanResponse,
  SettingsResponse,
  WebChatSettings,
} from "@/lib/api/types";
import { t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Settings") };
}

// Fallback si el backend todavía no tiene los endpoints de multimedia: no se
// rompe toda la pantalla de Configuración en un despliegue desfasado.
const MEDIA_FALLBACK: MediaSettings = {
  audio: { enabled: false, provider: "", model: "", has_api_key: false, using_platform_key: false },
  vision: { enabled: false, mode: "describir", provider: "", model: "", has_api_key: false, using_platform_key: false },
  catalog: { audio: [], vision: [] },
};

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; seccion?: string }>;
}) {
  const { tab, seccion } = await searchParams;
  const [res, advancedRes, webChatRes, mediaRes, catalogoRes, bajasRes, avisoRes, meRes, fallidosTodo, proveedorRes, pagosRes, cuentasRes, planRes, captarLeadsRes] = await Promise.all([
    apiFetch<SettingsResponse>("/admin/settings"),
    apiFetch<Parameters<typeof SettingsTabs>[0]["advanced"]>("/admin/settings/advanced"),
    apiFetch<WebChatSettings>("/admin/settings/web-chat"),
    apiFetch<Parameters<typeof SettingsTabs>[0]["media"]>("/admin/settings/media"),
    // Catálogo de opciones (SPEC-37): etiquetas, ayudas y rangos vienen del backend.
    apiFetch<CatalogoConfig>("/admin/settings/catalog"),
    apiFetch<BajasSettings>("/admin/settings/bajas"),
    // Aviso de tratamiento de datos y consentimiento del cliente (HU-CRM-16).
    apiFetch<AvisoDatos>("/admin/datos-cliente/aviso"),
    apiFetch<Me>("/admin/me"),
    // Fila de Mensajes fallidos del resumen (CFG-11): si no carga, la fila no aparece. Su contenido se abre en el cajón.
    pedirFallidos(),
    // Quién cobra los planes recurrentes (vivía en la lista de Habilidades, retirada en HU-AOS-95).
    apiFetch<SubscriptionProviderSettings>("/admin/settings/subscription-provider"),
    // Pagos del negocio (ADR-0220): los tipos con su cupo y las cuentas Wompi que usa el pago en línea.
    apiFetch<TiposDePago>("/pack/payments/types"),
    apiFetch<PaymentAccount[]>("/pack/payments/accounts"),
    // Nivel de IA por defecto de los agentes nuevos (HU-CFG-15): si el plan no se lee, decide el 409 de la API.
    apiFetch<PlanResponse>("/admin/plan"),
    // Captar leads se abre en el cajón, como el resto de ajustes.
    pedirConfigCaptarLeads(),
  ]);
  const [fallidosRes, avisosRes, zona] = fallidosTodo;
  const cabecera = (
    <PageHeader title={t("Settings")} description={t("How this business's assistant introduces itself and how it replies.")} helpSection="settings" />
  );
  if ((!res.ok && res.status === 403) || (!advancedRes.ok && advancedRes.status === 403)) {
    return (
      <div className="flex flex-col gap-6">
        {cabecera}
        <div className="rounded-lg border border-border-soft bg-surface">
          <EstadoDeError
            titulo={t("You don't have access to settings")}
            descripcion={t("Ask whoever manages the business for access.")}
          />
        </div>
      </div>
    );
  }
  if (!res.ok || !advancedRes.ok) {
    return (
      <div className="flex flex-col gap-6">
        {cabecera}
        <ErrorDeCarga titulo={t("We couldn't load the settings")} detalle={res.ok ? (advancedRes as { error: string }).error : res.error} />
      </div>
    );
  }

  // La política de WhatsApp Web solo la ve el master: el catálogo solo trae sus opciones para él.
  const esMaster = catalogoRes.ok && catalogoRes.data.opciones.some((o) => o.grupo === "whatsapp_web");
  const wawebRes = esMaster ? await apiFetch<WawebPolitica>("/admin/settings/whatsapp-web") : null;

  // Quien solo puede ver recibe los formularios sin botones de guardado. Si no se pudo saber quién es
  // (falló /admin/me), no se bloquea nada: el backend rechaza igual lo que no se puede, y culpar al
  // permiso a quien sí puede editar sería un error.
  const puedeEditar = meRes.ok ? puedeEditarConfiguracion(meRes.data) : true;

  return (
    <div className="flex flex-col gap-6">
      {cabecera}
      <SettingsTabs
        contenidoCaptarLeads={<CaptarLeadsContenido res={captarLeadsRes} puedeEditarAutomatizaciones={meRes.ok && puedeEditarAutomatizaciones(meRes.data)} />}
        contenidoFallidos={<FallidosContenido res={fallidosRes} eventsRes={avisosRes} zona={zona} />}
        esMaster={meRes.ok && meRes.data.role === "master"}
        incluyeAvanzado={incluyeAvanzado(funcionesDelPlanActual(planRes.ok ? planRes.data : null))}
        proveedorSuscripciones={proveedorRes.ok && hayQueElegirProveedor(proveedorRes.data) ? proveedorRes.data : null}
        fallidos={fallidosRes.ok ? fallidosRes.data.entries.length : null}
        advanced={advancedRes.data}
        defaultTab={tab}
        defaultSeccion={seccion}
        puedeEditar={puedeEditar}
        puedeEditarAutomatizaciones={meRes.ok && puedeEditarAutomatizaciones(meRes.data)}
        puedeSubirQr={meRes.ok && (meRes.data.role === "master" || meRes.data.role === "tester" || meRes.data.tenant?.role === "owner")}
        pagos={pagosRes.ok ? { tipos: pagosRes.data, cuentas: cuentasRes.ok ? cuentasRes.data : [] } : null}
        settings={res.data}
        webChat={webChatRes.ok ? webChatRes.data : { enabled: false, key: "", allowed_origins: [], turnstile_configured: false, turnstile_site_key: "", snippet: "" }}
        media={mediaRes.ok ? mediaRes.data : MEDIA_FALLBACK}
        catalogo={catalogoRes.ok ? catalogoRes.data : null}
        bajas={bajasRes.ok ? bajasRes.data : null}
        waweb={wawebRes?.ok ? wawebRes.data : null}
        datosCliente={{
          // El aviso conserva su criterio: sin saber quién es, solo lectura.
          puedeEditar: meRes.ok && puedeEditarConfiguracion(meRes.data),
          aviso: avisoRes.ok ? avisoRes.data : null,
          avisoError: avisoRes.ok ? undefined : avisoRes.error,
        }}
      />
    </div>
  );
}
