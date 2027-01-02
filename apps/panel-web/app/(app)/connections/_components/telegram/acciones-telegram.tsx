"use client";

import { Button } from "@/components/ui/button";
import { BFF_TELEGRAM, mensajeErrorTelegram } from "@/lib/conexion-telegram";
import { useAction } from "@/lib/use-action";
import { t } from "@/lib/i18n";

async function postAccion(connectionId: string, accion: "refresh" | "webhooks", exito: string) {
  const res = await fetch(`${BFF_TELEGRAM}/${encodeURIComponent(connectionId)}/${accion}`, { method: "POST" });
  const json = (await res.json().catch(() => ({}))) as { error?: string; code?: string };
  return {
    ok: res.ok,
    status: res.status,
    error: mensajeErrorTelegram(json.code, json.error ?? t("Couldn't complete the action.")),
    success: exito,
  };
}

/** Revisa ahora el token y el webhook del bot (lo mismo que el chequeo de cada 15 min). */
export function RefrescarTelegram({ connectionId }: { connectionId: string }) {
  const { run, pending } = useAction();
  return (
    <Button variant="outline" loading={pending} onClick={() => void run(() => postAccion(connectionId, "refresh", t("Check complete.")))}>
      {t("Check now")}
    </Button>
  );
}

/** Vuelve a apuntar el webhook del bot a solvershub (si otro sistema lo cambió). */
export function RepararWebhookTelegram({ connectionId }: { connectionId: string }) {
  const { run, pending } = useAction();
  return (
    <Button
      variant="ghost"
      size="sm"
      loading={pending}
      onClick={() => void run(() => postAccion(connectionId, "webhooks", t("Webhook registered again.")))}
    >
      {t("Repair")}
    </Button>
  );
}
