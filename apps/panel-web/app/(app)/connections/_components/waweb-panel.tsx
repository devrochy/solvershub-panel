"use client";

import { useCallback, useEffect, useState } from "react";

import { ResultadoConPlan } from "@/components/domain/aviso-limite-de-plan";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { WawebState } from "@/lib/api/types";
import { useFormato } from "@/components/shell/formato";
import { etiquetaPlataforma, nombreVinculado, telefonoVinculado } from "@/lib/waweb";
import { t, tr } from "@/lib/i18n";

type State = WawebState;

// El conector rota el QR cada ~20 s; 3 s da feedback inmediato al reiniciar.
const POLL_MS = 3000;

/** Vínculo por QR del canal WhatsApp Web: acepta el aviso y muestra el QR vigente. */
export function WawebPanel({ initial }: { initial: State }) {
  const { fechaHora } = useFormato();
  const [state, setState] = useState<State>(initial);
  const [status, setStatus] = useState<{ loading?: boolean; error?: string; code?: string; success?: string }>({});

  const refresh = useCallback(async () => {
    const res = await fetch("/api/meta/waweb");
    const json = (await res.json().catch(() => null)) as State | null;
    if (res.ok && json) setState(json);
  }, []);

  useEffect(() => {
    if (!state.risk_ok) return;
    const timer = setInterval(() => void refresh(), POLL_MS);
    return () => clearInterval(timer);
  }, [state.risk_ok, refresh]);

  async function run(action: "accept-risk" | "reset") {
    setStatus({ loading: true });
    const res = await fetch("/api/meta/waweb", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    const json = (await res.json().catch(() => ({}))) as { error?: string; code?: string };
    if (!res.ok) {
      // Aceptar el aviso crea la conexión (HU-BILL-19): puede chocar con el tope de conexiones del plan.
      setStatus({ error: json.error ?? t("Couldn't complete the action."), code: json.code });
      return;
    }
    setStatus({ success: action === "reset" ? t("Link reset.") : t("Notice accepted.") });
    await refresh();
  }

  const connected =
    Boolean(state.jid || state.phone) || /^(conectad|connected)/i.test(state.status);
  const nombre = nombreVinculado(state);
  const numero = telefonoVinculado(state);
  const plataforma = etiquetaPlataforma(state.platform);

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <CardTitle as="h3">{connected ? t("Linked") : t("Link your phone")}</CardTitle>
          <Badge variant={connected ? "success" : "warning"}>{connected ? t("Connected") : t("Not linked")}</Badge>
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        <p className="rounded-md border border-status-warning-border bg-status-warning-bg px-4 py-3 text-sm text-headline">
          {tr("<0>Unofficial channel:</0> WhatsApp can suspend this number. Use it only with a spare number.", {}, [(dentro) => <strong className="font-semibold">{dentro}</strong>])}
        </p>
        {state.last_error && <p className="text-sm text-status-danger-fg">{t("Last problem: {last_error}", { last_error: state.last_error })}</p>}

        {!state.risk_ok ? (
          <div className="flex flex-col gap-3 rounded-md border border-status-warning-border bg-status-warning-bg p-4">
            <p className="text-sm text-status-warning-fg">
              {t("Before you see the code, confirm that you understand the risk.")}
            </p>
            <div>
              <Button variant="accent" onClick={() => void run("accept-risk")} disabled={status.loading}>
                {status.loading ? t("Recording…") : t("I accept the risk")}
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-start gap-4">
            {state.jid || state.phone ? (
              <div className="flex w-full flex-col gap-2">
                {nombre && <p className="text-base font-medium text-headline">{nombre}</p>}
                <dl className="grid grid-cols-[minmax(0,8rem)_minmax(0,1fr)] gap-x-4 gap-y-1 text-sm">
                  {numero && (
                    <>
                      <dt className="text-text-soft">{t("Number")}</dt>
                      <dd className="font-medium tabular-nums text-headline">{numero}</dd>
                    </>
                  )}
                  {state.business_name && state.push_name && (
                    <>
                      <dt className="text-text-soft">{t("Business")}</dt>
                      <dd className="text-body">{state.business_name}</dd>
                    </>
                  )}
                  {plataforma && (
                    <>
                      <dt className="text-text-soft">{t("Device")}</dt>
                      <dd className="text-body">{plataforma}</dd>
                    </>
                  )}
                  {state.linked_at && (
                    <>
                      <dt className="text-text-soft">{t("Linked on")}</dt>
                      <dd className="text-body">{fechaHora(state.linked_at)}</dd>
                    </>
                  )}
                  {state.last_connected_at &&
                    state.last_connected_at !== state.linked_at && (
                      <>
                        <dt className="text-text-soft">{t("Last connected")}</dt>
                        <dd className="text-body">{fechaHora(state.last_connected_at)}</dd>
                      </>
                    )}
                </dl>
              </div>
            ) : state.qr_image ? (
              <div className="flex flex-col gap-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={state.qr_image}
                  alt={t("QR code to link WhatsApp")}
                  className="h-56 w-56 rounded-md border border-border-soft bg-white p-2"
                />
                <p className="text-xs text-text-soft">
                  {t("On your phone, open WhatsApp › Linked devices › Link a device and point the camera at this code. It renews itself.")}
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <Skeleton className="h-56 w-56" />
                <p className="text-xs text-text-soft">
                  {t("Preparing the code… If it doesn't appear in a few seconds, request a new one.")}
                </p>
              </div>
            )}

            <Button
              variant={state.qr_image || state.jid ? "outline" : "accent"}
              onClick={() => void run("reset")}
              disabled={status.loading}
            >
              {state.jid ? t("Reset link") : t("Request a new code")}
            </Button>
          </div>
        )}

        <ResultadoConPlan error={status.error} code={status.code} success={status.success} />
      </CardContent>
    </Card>
  );
}
