import { SeccionFicha } from "@/app/(app)/connections/_components/seccion-ficha";
import { WebChatForm } from "@/app/(app)/settings/_components/web-chat-form";
import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { apiFetch } from "@/lib/api/server";
import type { CatalogoConfig, Me, WebChatSettings } from "@/lib/api/types";
import { fichaDePestana } from "@/lib/conexion-ficha-servidor";
import { puedeEditarConfiguracion } from "@/lib/configuracion-secciones";
import { t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Appearance") };
}

/** Chat web: activarlo, dominios permitidos y Turnstile (el mismo formulario de Configuración → Chat web). */
export default async function AparienciaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ficha = await fichaDePestana(id, "apariencia");
  if (!ficha) return null;
  const [res, catalogoRes, meRes] = await Promise.all([
    apiFetch<WebChatSettings>("/admin/settings/web-chat"),
    apiFetch<CatalogoConfig>("/admin/settings/catalog"),
    apiFetch<Me>("/admin/me"),
  ]);
  const puedeEditar = meRes.ok && puedeEditarConfiguracion(meRes.data);

  return (
    <SeccionFicha
      titulo={t("Appearance")}
      descripcion={t("Where the chat appears on your site. It's the same setting as in Settings → Web chat.")}
    >
      {res.ok ? (
        <WebChatForm
          webChat={res.data}
          catalogo={catalogoRes.ok ? catalogoRes.data : null}
          puedeEditar={puedeEditar}
          conFragmento={false}
        />
      ) : (
        <ErrorDeCarga titulo={t("Couldn't load the web chat")} detalle={res.error} />
      )}
    </SeccionFicha>
  );
}
