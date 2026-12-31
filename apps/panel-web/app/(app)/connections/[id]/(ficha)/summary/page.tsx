import { CheckCircle2 } from "lucide-react";

import { ReregistrarWebhooksTwilio, RefrescarTwilio } from "@/app/(app)/connections/_components/twilio/acciones-twilio";
import { CodigoDeUnionTwilio, CopiarTwilio } from "@/app/(app)/connections/_components/twilio/sandbox-twilio";
import { SeccionFicha } from "@/app/(app)/connections/_components/seccion-ficha";
import { ResumenTelegram } from "@/app/(app)/connections/_components/telegram/resumen-telegram";
import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { apiFetch } from "@/lib/api/server";
import type { Me } from "@/lib/api/types";
import { fichaDePestana } from "@/lib/conexion-ficha-servidor";
import {
  esSandbox,
  estadoTwilio,
  mensajeDeUnion,
  numeroLegible,
  puedeEscribirTwilio,
  type ConexionTwilio,
} from "@/lib/conexion-twilio";
import { localeTag, t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Overview and health") };
}

/** Una fila de datos: qué es, su valor y, si hay, su acción a la derecha. */
function Fila({ titulo, detalle, children }: { titulo: string; detalle: React.ReactNode; children?: React.ReactNode }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 border-t border-border-soft py-3 text-sm first:border-t-0">
      <span className="flex min-w-0 flex-col">
        <span className="text-headline">{titulo}</span>
        <span className="text-xs text-text-soft break-all">{detalle}</span>
      </span>
      {children}
    </li>
  );
}

/**
 * Resumen y salud de un número de WhatsApp vía Twilio (HU-CONN-13, ADR-0186 §10): el estado de la última
 * revisión en palabras, el número y la cuenta, y la recepción de mensajes (webhooks). Revisar ahora y registrar
 * de nuevo los webhooks son del propietario o el master; pausar y eliminar están en la cabecera.
 *
 * En el Sandbox de Twilio (HU-CONN-20) no hay webhooks que registrar por API: la ficha muestra las dos direcciones
 * para copiarlas en la consola de Twilio, si ya llegó el primer mensaje que lo confirma, y el `join <código>` con
 * el que cada teléfono de prueba se une (vence a los 3 días).
 */
export default async function ResumenTwilioPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ alta?: string }>;
}) {
  const [{ id }, { alta }] = await Promise.all([params, searchParams]);
  const ficha = await fichaDePestana(id, "resumen");
  if (!ficha) return null;
  // Telegram (ADR-0199) tiene su propio resumen: bot, webhook y pendientes.
  if (ficha.tipo === "telegram") return <ResumenTelegram id={id} alta={alta} />;
  const [res, me] = await Promise.all([
    apiFetch<ConexionTwilio>(`/admin/connections/twilio/${encodeURIComponent(id)}`),
    apiFetch<Me>("/admin/me"),
  ]);
  if (!res.ok) {
    return (
      <SeccionFicha titulo={t("Overview and health")}>
        <ErrorDeCarga titulo={t("Couldn't load the Twilio connection")} detalle={res.error} />
      </SeccionFicha>
    );
  }
  const c = res.data;
  const escribe = me.ok && puedeEscribirTwilio(me.data);
  const sandbox = esSandbox(c);
  const estado = c.active ? estadoTwilio(c.status, c.modo) : { label: t("Paused"), tono: "neutral" as const, detalle: t("It doesn't receive or send messages until you resume it.") };

  return (
    <SeccionFicha
      titulo={estado.label}
      descripcion={estado.detalle}
      acciones={escribe ? <RefrescarTwilio connectionId={c.connection_id} /> : undefined}
    >
      {alta === "1" && (
        <div role="status" className="flex items-start gap-2 rounded-lg border border-status-success-border bg-status-success-bg p-4 text-sm">
          <CheckCircle2 className="mt-0.5 h-4 w-4 text-status-success-fg" aria-hidden />
          <p className="text-body">
            {sandbox
              ? t("The Sandbox is connected. You still need to paste the two Receiving messages addresses into the Twilio console and message it from a joined phone.")
              : t("Your number is connected. Message it from your WhatsApp and send a test from the Test tab to confirm it.")}
          </p>
        </div>
      )}

      {c.last_error_code != null && (
        <p className="rounded-md border border-status-warning-border bg-status-warning-bg px-4 py-3 text-sm text-headline">
          {t("Twilio replied with code {last_error_code} on the last check.", { last_error_code: c.last_error_code })}
        </p>
      )}

      <Card>
        <CardHeader>
          <CardTitle as="h3">{t("Number")}</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="flex flex-col">
            <Fila titulo="WhatsApp" detalle={<span className="tabular-nums">{numeroLegible(c.sender_e164)}</span>}>
              <span className="flex flex-wrap gap-2">
                {sandbox && <Badge variant="accent">Sandbox</Badge>}
                <Badge variant={estado.tono}>{estado.label}</Badge>
              </span>
            </Fila>
            {sandbox ? (
              <Fila
                titulo={t("Shared Twilio number")}
                detalle={t("For testing only in this environment: it only gets messages from people who joined your sandbox.")}
              />
            ) : (
              <>
                {c.display_name && <Fila titulo={t("Display name")} detalle={c.display_name} />}
                <Fila titulo={t("Status in Twilio")} detalle={c.sender_status || t("Not checked")} />
              </>
            )}
            <Fila titulo={t("Twilio account")} detalle={c.account_sid} />
          </ul>
        </CardContent>
      </Card>

      {sandbox && (
        <Card>
          <CardHeader>
            <CardTitle as="h3">{t("Join the sandbox")}</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-col">
              <Fila
                titulo={t("Send “{mensajeDeUnion}” to {numeroLegible}", { mensajeDeUnion: mensajeDeUnion(c.sandbox_join_code), numeroLegible: numeroLegible(c.sender_e164) })}
                detalle={t("From each test phone, on WhatsApp. The join expires after 3 days: then you have to send it again.")}
              >
                {escribe && <CodigoDeUnionTwilio connectionId={c.connection_id} actual={c.sandbox_join_code ?? null} />}
              </Fila>
            </ul>
          </CardContent>
        </Card>
      )}

      {sandbox ? (
        <Card>
          <CardHeader>
            <CardTitle as="h3">{t("Receiving messages")}</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-col">
              <Fila
                titulo={c.webhook_confirmado_at ? t("Addresses confirmed") : t("Paste these addresses into the Twilio console")}
                detalle={
                  c.webhook_confirmado_at
                    ? t("The first message arrived on {value}.", { value: new Date(c.webhook_confirmado_at).toLocaleString(localeTag()) })
                    : t("Messaging › Try it out › Send a WhatsApp message › Sandbox settings. It's confirmed with the first message you send to the sandbox.")
                }
              />
              {c.webhook_inbound_url && (
                <Fila titulo="When a message comes in (POST)" detalle={c.webhook_inbound_url}>
                  <CopiarTwilio texto={c.webhook_inbound_url} etiqueta={t("the incoming messages address")} />
                </Fila>
              )}
              {c.webhook_status_url && (
                <Fila titulo="Status callback URL (POST)" detalle={c.webhook_status_url}>
                  <CopiarTwilio texto={c.webhook_status_url} etiqueta={t("the status address")} />
                </Fila>
              )}
            </ul>
          </CardContent>
        </Card>
      ) : (
      <Card>
        <CardHeader>
          <CardTitle as="h3">{t("Receiving messages")}</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="flex flex-col">
            <Fila
              titulo={t("Number webhooks")}
              detalle={
                c.status === "degraded"
                  ? t("If someone changed them in the Twilio console, register them again.")
                  : t("Twilio notifies solvershub of each message and its delivery.")
              }
            >
              {escribe && <ReregistrarWebhooksTwilio connectionId={c.connection_id} />}
            </Fila>
            {c.webhook_inbound_url && <Fila titulo={t("Incoming messages")} detalle={c.webhook_inbound_url} />}
            {c.webhook_status_url && <Fila titulo={t("Delivery statuses")} detalle={c.webhook_status_url} />}
            {c.tenia_webhook_previo && (
              <Fila
                titulo={t("Previous address")}
                detalle={t("The number was sending its messages to another address before you connected it: we saved it.")}
              />
            )}
          </ul>
        </CardContent>
      </Card>
      )}
    </SeccionFicha>
  );
}
