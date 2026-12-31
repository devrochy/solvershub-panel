import { InstalacionChatWeb } from "@/app/(app)/connections/_components/instalacion-chat-web";
import { SeccionFicha } from "@/app/(app)/connections/_components/seccion-ficha";
import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { apiFetch } from "@/lib/api/server";
import type { WebChatSettings } from "@/lib/api/types";
import { fichaDePestana } from "@/lib/conexion-ficha-servidor";
import { t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Installation") };
}

/** Chat web: el fragmento para pegar en el sitio del negocio. */
export default async function InstalacionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ficha = await fichaDePestana(id, "instalacion");
  if (!ficha) return null;
  const res = await apiFetch<WebChatSettings>("/admin/settings/web-chat");

  return (
    <SeccionFicha titulo={t("Installation")} descripcion={t("Paste this snippet on your site and your visitors talk with the same agent.")}>
      {res.ok ? (
        <InstalacionChatWeb snippet={res.data.snippet} />
      ) : (
        <ErrorDeCarga titulo={t("Couldn't load the web chat")} detalle={res.error} />
      )}
    </SeccionFicha>
  );
}
