import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { EstadoDeError } from "@/components/ui/estado-de-error";
import { PageHeader } from "@/components/ui/page-header";
import { apiFetch, getBusinessTimezone } from "@/lib/api/server";
import type { CatalogoDeMensajes } from "@/lib/api/types";

import { CatalogoMensajes } from "./_components/catalogo-mensajes";
import { t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Messages") };
}

const DESCRIPCION =
  () => t("Everything your assistant writes to a customer, in one place: WhatsApp templates, event notifications, messages with buttons and your skills' texts. This is view only; each message is edited where it always is.");

/** Catálogo unificado de mensajes (ADR-0178, pista D0): solo lectura, enlaza a los editores actuales. */
export default async function MensajesPage() {
  const [res, zona] = await Promise.all([
    apiFetch<CatalogoDeMensajes>("/mensajes/catalogo"),
    getBusinessTimezone(),
  ]);

  if (!res.ok) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title={t("Messages")} description={DESCRIPCION()} helpSection="connections" />
        {res.status === 403 ? (
          <div className="rounded-lg border border-border-soft bg-surface">
            <EstadoDeError
              tono="neutro"
              titulo={t("You don't have access to messages")}
              descripcion={t("Your role doesn't have access to any of the sections where messages live. Ask the business owner for access.")}
            />
          </div>
        ) : (
          <ErrorDeCarga titulo={t("We couldn't load the messages")} detalle={res.error} />
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("Messages")} description={DESCRIPCION()} helpSection="connections" />
      <CatalogoMensajes catalogo={res.data} timezone={zona} />
    </div>
  );
}
