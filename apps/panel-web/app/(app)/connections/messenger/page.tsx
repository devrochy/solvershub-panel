import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { SinAcceso } from "@/components/shell/guardia-de-seccion";
import { PageHeader } from "@/components/ui/page-header";
import { apiFetch } from "@/lib/api/server";
import type { EstadoMessenger } from "@/lib/messenger-alta";

import { MessengerAlta } from "./_components/messenger-alta";
import { t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Connect Messenger") };
}

export default async function ConectarMessengerPage() {
  const res = await apiFetch<EstadoMessenger>("/admin/meta/messenger");
  // Un permiso que falta no es una falla de conexión.
  if (!res.ok && res.status === 403) return <SinAcceso destino={null} />;
  if (!res.ok) {
    return <ErrorDeCarga titulo={t("Couldn't prepare the Messenger connection")} detalle={res.error} />;
  }
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t("Connect Messenger")}
        description={t("Connect your business's Facebook Page so your agent can reply to its messages.")}
      />
      <MessengerAlta estado={res.data} />
    </div>
  );
}
