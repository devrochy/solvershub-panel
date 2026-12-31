import Link from "next/link";
import { CheckCircle2 } from "lucide-react";

import { MensajePrueba } from "@/app/(app)/connections/_components/meta/mensaje-prueba";
import {
  MetodoDePago,
  PermisoDeAcceso,
  RevisarAhora,
  VolverAConectar,
} from "@/app/(app)/connections/_components/meta/meta-health-actions";
import { MetaHealthChecks } from "@/app/(app)/connections/_components/meta/meta-health-checks";
import { SeccionFicha } from "@/app/(app)/connections/_components/seccion-ficha";
import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { apiFetch, getBusinessTimezone } from "@/lib/api/server";
import type { components } from "@/lib/api/schema";
import { fichaDePestana } from "@/lib/conexion-ficha-servidor";
import { formatDate, formatDateTime } from "@/lib/format";
import { ANCLA_WEBHOOKS, anclaFacturacion } from "@/lib/meta-salud";
import { localized, t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Health") };
}

type HealthConnection = components["schemas"]["HealthConnection"];
type Opciones = components["schemas"]["TestMessageOptions"];

const ORIGENES: Record<string, string> = localized(() => ({
  byok: t("Your own Meta app"),
  embedded_signup: t("Connected with Facebook"),
  manual: t("Details entered by hand"),
}));

function vencimientoDelPermiso(fecha: string | null | undefined) {
  if (!fecha) return <span className="text-text-soft">{t("No expiration date")}</span>;
  const dias = Math.ceil((new Date(fecha).getTime() - Date.now()) / 86400000);
  if (dias <= 0) return <Badge variant="danger">{t("Expired on {date}", { date: formatDate(fecha) })}</Badge>;
  if (dias <= 7) return <Badge variant="warning">{dias === 1 ? t("Expires in {dias} day", { dias }) : t("Expires in {dias} days", { dias })}</Badge>;
  return <span className="text-text-soft">{t("Expires on {date}", { date: formatDate(fecha) })}</span>;
}

/** Una fila de mantenimiento: qué es, cómo está y su acción a la derecha. */
function Fila({ id, titulo, detalle, children }: { id?: string; titulo: string; detalle: React.ReactNode; children: React.ReactNode }) {
  return (
    <li id={id} className="flex scroll-mt-20 flex-wrap items-center justify-between gap-3 border-t border-border-soft py-3 text-sm first:border-t-0">
      <span className="flex min-w-0 flex-col">
        <span className="text-headline">{titulo}</span>
        <span className="text-xs">{detalle}</span>
      </span>
      {children}
    </li>
  );
}

/**
 * Salud de la cuenta de Meta del número (HU-UX-09, rediseñada en CON-09): arriba si todo funciona
 * y una sola acción, «Revisar ahora»; luego cada revisión en palabras con su arreglo, el
 * mantenimiento (permiso, pago, recepción) y el mensaje de prueba. Eliminar la cuenta está en el
 * menú de la cabecera.
 */
export default async function SaludPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ alta?: string }>;
}) {
  const [{ id }, { alta }] = await Promise.all([params, searchParams]);
  const ficha = await fichaDePestana(id, "salud");
  const metaId = ficha?.conexion.meta_connection_id;
  if (!ficha || !metaId) return null;
  const [healthRes, pruebaRes, zona] = await Promise.all([
    apiFetch<{ connections: HealthConnection[] }>("/admin/meta/health"),
    apiFetch<Opciones>(`/admin/meta/connections/${encodeURIComponent(metaId)}/test-message`),
    getBusinessTimezone(),
  ]);
  const cuenta = healthRes.ok ? healthRes.data.connections.find((c) => c.id === metaId) : undefined;
  if (!cuenta) {
    return (
      <SeccionFicha titulo={t("Health")}>
        {healthRes.ok ? (
          <ErrorDeCarga titulo={t("We couldn't find this number's Meta account")} />
        ) : (
          <ErrorDeCarga titulo={t("Couldn't check the health")} detalle={healthRes.error} />
        )}
      </SeccionFicha>
    );
  }

  const checks = cuenta.checks ?? [];
  const pendientes = checks.filter((c) => c.ok === false).length;
  const titulo =
    checks.length === 0 ? t("Health") : pendientes === 0 ? t("Everything works") : (pendientes === 1 ? t("{pendientes} thing to check", { pendientes }) : t("{pendientes} things to check", { pendientes }));
  const entorno = cuenta.environment === "production" ? t("In production") : t("In trial");
  const revisado = cuenta.last_health_check_at ? t("Checked on {dateTime}", { dateTime: formatDateTime(cuenta.last_health_check_at, zona) }) : t("Not checked");

  return (
    <SeccionFicha
      titulo={titulo}
      descripcion={`${revisado} · ${entorno} · ${ORIGENES[cuenta.origin] ?? t("WhatsApp Business account")}.`}
      acciones={<RevisarAhora connectionId={cuenta.id} />}
    >
      {alta === "1" && cuenta.status === "connected" && (
        <div role="status" className="flex items-start gap-2 rounded-lg border border-status-success-border bg-status-success-bg p-4 text-sm">
          <CheckCircle2 className="mt-0.5 h-4 w-4 text-status-success-fg" aria-hidden />
          <p className="text-body">
            {t("Your number is connected. Send a test message to confirm it and add the payment method in Meta's WhatsApp Manager.")}
          </p>
        </div>
      )}

      {cuenta.status_reason && (
        <p className="rounded-md border border-status-warning-border bg-status-warning-bg px-4 py-3 text-sm text-headline">
          {cuenta.status_reason}
        </p>
      )}

      <Card>
        <CardHeader>
          <CardTitle as="h3">{t("Review||revision")}</CardTitle>
        </CardHeader>
        <CardContent>
          <MetaHealthChecks connectionId={cuenta.id} checks={checks} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle as="h3">{t("Maintenance")}</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="flex flex-col">
            <Fila titulo={t("Meta access permission")} detalle={vencimientoDelPermiso(cuenta.token_expires_at)}>
              <PermisoDeAcceso connectionId={cuenta.id} />
            </Fila>
            <Fila
              id={anclaFacturacion(cuenta.id)}
              titulo={t("Payment method on Meta")}
              detalle={<span className="text-text-soft">{t("Meta doesn't report it: mark it once you add it in WhatsApp Manager.")}</span>}
            >
              <MetodoDePago connectionId={cuenta.id} billingStatus={cuenta.billing_manual_status ?? ""} />
            </Fila>
            <Fila
              id={ANCLA_WEBHOOKS}
              titulo={t("Receiving messages")}
              detalle={<span className="text-text-soft">{t("If messages stop arriving, connect it again.")}</span>}
            >
              <VolverAConectar connectionId={cuenta.id} />
            </Fila>
            {cuenta.origin === "byok" && (
              <Fila
                titulo={cuenta.environment === "sandbox" ? t("Move to production") : t("Your app's requirements")}
                detalle={
                  <span className="text-text-soft">
                    {cuenta.environment === "sandbox"
                      ? t("Your Meta app is in test mode: it only serves test numbers.")
                      : t("What Meta asks of your app to stay in production.")}
                  </span>
                }
              >
                <Button asChild variant="ghost" size="sm">
                  <Link href={`/connections/${id}/production/go-live`}>{cuenta.environment === "sandbox" ? t("Get started") : t("View")}</Link>
                </Button>
              </Fila>
            )}
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle as="h3">{t("Send a test message")}</CardTitle>
        </CardHeader>
        <CardContent>
          {pruebaRes.ok ? (
            <MensajePrueba connectionId={cuenta.id} opciones={pruebaRes.data} />
          ) : (
            <ErrorDeCarga titulo={t("Couldn't prepare the test")} detalle={pruebaRes.error} />
          )}
        </CardContent>
      </Card>
    </SeccionFicha>
  );
}
