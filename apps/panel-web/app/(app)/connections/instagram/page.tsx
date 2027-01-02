import { ChevronDown } from "lucide-react";

import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { SinAcceso } from "@/components/shell/guardia-de-seccion";
import { PageHeader } from "@/components/ui/page-header";
import { apiFetch } from "@/lib/api/server";
import type { CuentaDeInstagram, EstadoInstagram } from "@/lib/instagram-alta";

import { InstagramAlta } from "./_components/instagram-alta";
import { InstagramCuentas } from "./_components/instagram-cuentas";
import { InstagramLogin } from "./_components/instagram-login";
import { t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Connect Instagram") };
}

/**
 * Alta de Instagram (CON-16): las cuentas ya conectadas arriba; para conectar otra, el inicio de
 * sesión con Instagram primero y la Página de Facebook vinculada plegada debajo.
 */
export default async function ConectarInstagramPage() {
  const [res, cuentasRes] = await Promise.all([
    apiFetch<EstadoInstagram>("/admin/meta/instagram"),
    apiFetch<{ accounts: CuentaDeInstagram[] }>("/admin/meta/instagram/accounts"),
  ]);
  // Un permiso que falta no es una falla de conexión.
  if (!res.ok && res.status === 403) return <SinAcceso destino={null} />;
  if (!res.ok) {
    return <ErrorDeCarga titulo={t("Couldn't prepare the Instagram connection")} detalle={res.error} />;
  }
  const cuentas = cuentasRes.ok ? cuentasRes.data.accounts : [];
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t("Connect Instagram")}
        description={t("Connect your business's professional Instagram account so your agent can reply to its direct messages.")}
      />

      {!cuentasRes.ok && <ErrorDeCarga titulo={t("Couldn't load your Instagram accounts")} detalle={cuentasRes.error} />}
      {cuentas.length > 0 && (
        <section aria-labelledby="titulo-cuentas" className="flex flex-col gap-3">
          <h2 id="titulo-cuentas" className="font-display text-sh-block text-headline">
            {t("Your accounts")}
          </h2>
          <InstagramCuentas cuentas={cuentas} />
        </section>
      )}

      <section aria-labelledby="titulo-conectar" className="flex flex-col gap-4">
        <h2 id="titulo-conectar" className="font-display text-sh-block text-headline">
          {cuentas.length > 0 ? t("Connect another account") : t("Connect an account")}
        </h2>
        {res.data.login_available ? (
          <>
            <InstagramLogin />
            <details className="group rounded-lg border border-border-soft bg-surface">
              <summary className="flex min-h-14 cursor-pointer items-center justify-between gap-3 px-5 py-3">
                <span className="flex flex-col">
                  <span className="text-sm font-medium text-headline">{t("With the linked Facebook Page")}</span>
                  <span className="text-xs text-text-soft">{t("If your Instagram account is joined to a Facebook Page.")}</span>
                </span>
                <ChevronDown aria-hidden className="h-4 w-4 shrink-0 text-text-soft transition-transform group-open:rotate-180" />
              </summary>
              <div className="border-t border-border-soft px-5 py-5">
                <InstagramAlta estado={res.data} />
              </div>
            </details>
          </>
        ) : (
          <InstagramAlta estado={res.data} />
        )}
      </section>
    </div>
  );
}
