import Link from "next/link";

import { SeccionFicha } from "@/app/(app)/connections/_components/seccion-ficha";
import { InstagramCuentas } from "@/app/(app)/connections/instagram/_components/instagram-cuentas";
import { AvisoGoogle } from "@/components/domain/aviso-google";
import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { apiFetch } from "@/lib/api/server";
import type { ListaDeAgendas, Me } from "@/lib/api/types";
import { fichaDePestana, type FichaCargada } from "@/lib/conexion-ficha-servidor";
import { actividadDeLaSemana } from "@/lib/conexiones";
import type { CuentaDeInstagram } from "@/lib/instagram-alta";
import { t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Account") };
}

/**
 * Cuenta de la conexión: Google Calendar (HU-CAL-08: estado, correo, reconectar, pausar o
 * desconectar), Instagram (la cuenta con su prueba de mensajes) o Messenger (la Página).
 */
export default async function CuentaPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ google?: string }>;
}) {
  const [{ id }, { google }] = await Promise.all([params, searchParams]);
  const ficha = await fichaDePestana(id, "cuenta");
  if (!ficha) return null;
  if (ficha.tipo === "google_calendar") return <CuentaGoogle ficha={ficha} aviso={google} />;
  return <CuentaMeta ficha={ficha} />;
}

async function CuentaGoogle({ ficha, aviso }: { ficha: FichaCargada; aviso?: string }) {
  const c = ficha.conexion;
  const [agendasRes, meRes] = await Promise.all([
    apiFetch<ListaDeAgendas>("/pack/calendar/calendars"),
    apiFetch<Me>("/admin/me"),
  ]);
  const agenda = agendasRes.ok ? agendasRes.data.calendars.find((a) => a.connection_id === c.id) : undefined;
  const puedeEditar = meRes.ok && meRes.data.permissions.connections === "write";
  const correo = agenda?.account_email || c.external_id;
  const vuelta = encodeURIComponent(`/connections/${c.id}/account`);

  return (
    <SeccionFicha titulo={t("Account")} descripcion={t("The Google account where your agent books appointments.")}>
      <AvisoGoogle codigo={aviso} />
      <Card>
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-3">
          <CardTitle as="h3">Google Calendar</CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            {puedeEditar && (
              <Button asChild variant="outline">
                {/* `<a>` y no `<Link>`: el inicio del OAuth no se pre-carga (HU-CAL-07). */}
                <a href={`/api/calendar/oauth?connection_id=${c.id}&next=${vuelta}`}>{t("Reconnect")}</a>
              </Button>
            )}
            <Button asChild variant="ghost">
              <Link href="/calendar">{t("View Schedule")}</Link>
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-[minmax(0,10rem)_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">
            <dt className="text-text-soft">{t("Account")}</dt>
            <dd className="text-body">{correo || "—"}</dd>
            {c.is_primary && (
              <>
                <dt className="text-text-soft">{t("Usage||uso")}</dt>
                <dd className="text-body">{t("It's the business's main calendar")}</dd>
              </>
            )}
            <dt className="text-text-soft">{t("Credentials")}</dt>
            <dd>
              <Link href="/skills/pack_calendar" className="text-link hover:underline">
                {t("The Google app ones, in the Schedule skill")}
              </Link>
            </dd>
          </dl>
        </CardContent>
      </Card>
    </SeccionFicha>
  );
}

async function CuentaMeta({ ficha }: { ficha: FichaCargada }) {
  const c = ficha.conexion;
  const instagram = ficha.tipo === "instagram";
  const cuentasRes = instagram
    ? await apiFetch<{ accounts: CuentaDeInstagram[] }>("/admin/meta/instagram/accounts")
    : null;
  const cuentas = cuentasRes?.ok ? cuentasRes.data.accounts : [];
  // La conexión guarda el id de la cuenta de Instagram; si no coincide, se muestran todas.
  const propias = cuentas.filter((x) => x.ig_user_id === c.external_id);
  const gestion = instagram ? "/connections/instagram" : "/connections/messenger";

  return (
    <SeccionFicha
      titulo={t("Account")}
      descripcion={instagram ? t("The Instagram professional account your agent handles. Last 7 days: {actividadDeLaSemana}.", { actividadDeLaSemana: actividadDeLaSemana(c.usage_7d).toLowerCase() }) : t("The Facebook Page your agent handles. Last 7 days: {actividadDeLaSemana}.", { actividadDeLaSemana: actividadDeLaSemana(c.usage_7d).toLowerCase() })}
      acciones={
        <Button asChild variant="ghost">
          <Link href={gestion}>{instagram ? t("Connect another account") : t("Connect another Page")}</Link>
        </Button>
      }
    >
      {cuentasRes && !cuentasRes.ok && (
        <ErrorDeCarga titulo={t("Couldn't load your Instagram accounts")} detalle={cuentasRes.error} />
      )}
      {instagram ? (
        <InstagramCuentas cuentas={propias.length > 0 ? propias : cuentas} />
      ) : (
        <Card>
          <CardHeader>
            <CardTitle as="h3">{c.label}</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-body">{t("Your agent replies to the messages people send this Page.")}</CardContent>
        </Card>
      )}
    </SeccionFicha>
  );
}
