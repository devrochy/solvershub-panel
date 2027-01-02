import { redirect } from "next/navigation";

import { WebChatForm } from "@/app/(app)/settings/_components/web-chat-form";
import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { PageHeader } from "@/components/ui/page-header";
import { apiFetch } from "@/lib/api/server";
import type { CatalogoConfig, Me, WebChatSettings } from "@/lib/api/types";
import { unicaDeTipo } from "@/lib/conexion-ficha";
import { cargarConsola } from "@/lib/conexion-ficha-servidor";
import { puedeEditarConfiguracion } from "@/lib/configuracion-secciones";
import { t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Web chat") };
}

/**
 * Alta del chat web desde «Agregar conexión» (HU-UX-09). La conexión `webchat` nace al guardar
 * el widget: si ya existe, su ficha; si no, el mismo formulario de Configuración → Chat web.
 */
export default async function ChatWebPage() {
  const consola = await cargarConsola();
  const existente = consola.ok ? unicaDeTipo(consola.data.items, "webchat") : null;
  if (existente) redirect(`/connections/${existente.id}/appearance`);

  const [res, catalogoRes, meRes] = await Promise.all([
    apiFetch<WebChatSettings>("/admin/settings/web-chat"),
    apiFetch<CatalogoConfig>("/admin/settings/catalog"),
    apiFetch<Me>("/admin/me"),
  ]);
  if (!res.ok) {
    return <ErrorDeCarga titulo={t("Couldn't load the web chat")} detalle={res.error} />;
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t("Connect web chat")}
        description={t("Turn it on, enter the sites where it appears and save. Then copy the snippet and paste it into your site.")}
      />
      <WebChatForm
        webChat={res.data}
        catalogo={catalogoRes.ok ? catalogoRes.data : null}
        puedeEditar={meRes.ok && puedeEditarConfiguracion(meRes.data)}
      />
    </div>
  );
}
