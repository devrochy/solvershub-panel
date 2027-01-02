import Link from "next/link";

import { WebhookRegister } from "@/app/(app)/connections/_components/meta/webhook-register";
import { SeccionFicha } from "@/app/(app)/connections/_components/seccion-ficha";
import { BotonCopiar } from "@/components/domain/boton-copiar";
import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { apiFetch } from "@/lib/api/server";
import type { components } from "@/lib/api/schema";
import type { ConnectionsResponse } from "@/lib/api/types";
import { fichaDePestana } from "@/lib/conexion-ficha-servidor";
import { localized, t } from "@/lib/i18n";

export const metadata = { title: "Webhook" };

type Subscription = components["schemas"]["SubscriptionItem"];

const ORIGENES: Record<string, string> = localized(() => ({
  byok: t("Your own Meta app"),
  embedded_signup: t("Connected with Facebook"),
  manual: t("Details entered by hand"),
}));

/**
 * Webhook de la cuenta de Meta (CON-17): por dónde Meta le avisa a SolversHub de cada mensaje.
 * La dirección se copia con un botón; el registro se lee en una lista de datos.
 */
export default async function WebhookPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ficha = await fichaDePestana(id, "webhook");
  const metaId = ficha?.conexion.meta_connection_id;
  if (!metaId) return null;
  const [webhooksRes, connectionsRes] = await Promise.all([
    apiFetch<{ subscriptions: Subscription[] }>("/admin/meta/webhooks"),
    apiFetch<ConnectionsResponse>("/admin/connections"),
  ]);
  const suscripcion = webhooksRes.ok ? webhooksRes.data.subscriptions.find((s) => s.connection_id === metaId) : undefined;
  const webhookUrl = connectionsRes.ok ? connectionsRes.data.webhook_url : null;

  return (
    <SeccionFicha
      titulo="Webhook"
      descripcion={t("The address Meta uses to notify SolversHub of each message that arrives at this account.")}
      acciones={
        <Button asChild variant="ghost">
          <Link href={`/connections/${id}/webhook/credentials`}>{t("Account details")}</Link>
        </Button>
      }
    >
      {webhookUrl && (
        <Card>
          <CardHeader>
            <CardTitle as="h3">{t("Webhook address")}</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <code className="block break-all rounded-md bg-bg-deep px-3 py-2 font-mono text-xs text-body">{webhookUrl}</code>
            <div>
              <BotonCopiar texto={webhookUrl} etiqueta={t("Copy address")} />
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle as="h3">{t("Registration in Meta")}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {!webhooksRes.ok ? (
            <ErrorDeCarga titulo={t("Couldn't read the webhook registration")} detalle={webhooksRes.error} />
          ) : !suscripcion ? (
            <p className="text-sm text-text-soft">{t("This account doesn't have the webhook registered in Meta yet.")}</p>
          ) : (
            <>
              <dl className="grid grid-cols-[minmax(0,10rem)_minmax(0,1fr)] gap-x-4 gap-y-3 text-sm">
                <dt className="text-text-soft">{t("Status")}</dt>
                <dd>
                  {suscripcion.active === null ? (
                    <Badge variant="neutral">{t("No data||datos")}</Badge>
                  ) : (
                    <Badge variant={suscripcion.active ? "success" : "danger"}>{suscripcion.active ? t("Receives messages") : t("Doesn't receive messages")}</Badge>
                  )}
                </dd>
                <dt className="text-text-soft">{t("Meta app")}</dt>
                <dd className="text-body">
                  {suscripcion.uses_platform_app ? t("SolversHub's") : (ORIGENES[suscripcion.origin] ?? suscripcion.origin)}
                </dd>
                <dt className="text-text-soft">{t("Registered address")}</dt>
                <dd className="break-all font-mono text-xs text-body">{suscripcion.callback_url ?? "—"}</dd>
                <dt className="text-text-soft">{t("Notifications it receives")}</dt>
                <dd className="text-body">{suscripcion.fields.length > 0 ? suscripcion.fields.join(", ") : "—"}</dd>
                {suscripcion.last_error && (
                  <>
                    <dt className="text-text-soft">{t("Last error")}</dt>
                    <dd className="break-all text-status-danger-fg">{suscripcion.last_error}</dd>
                  </>
                )}
              </dl>
              <WebhookRegister
                connectionId={suscripcion.connection_id}
                canRegister={suscripcion.can_register}
                usesPlatformApp={suscripcion.uses_platform_app}
              />
            </>
          )}
        </CardContent>
      </Card>
    </SeccionFicha>
  );
}
