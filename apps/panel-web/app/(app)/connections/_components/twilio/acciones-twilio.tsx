"use client";

import { Button } from "@/components/ui/button";
import { BFF_TWILIO, mensajeErrorTwilio } from "@/lib/conexion-twilio";
import { useAction } from "@/lib/use-action";
import { t } from "@/lib/i18n";

async function postAccion(connectionId: string, accion: "refresh" | "webhooks", exito: string) {
  const res = await fetch(`${BFF_TWILIO}/${encodeURIComponent(connectionId)}/${accion}`, { method: "POST" });
  const json = (await res.json().catch(() => ({}))) as { error?: string; code?: string };
  return {
    ok: res.ok,
    status: res.status,
    error: mensajeErrorTwilio(json.code, json.error ?? t("Couldn't complete the action.")),
    success: exito,
  };
}

/** Revisa ahora la cuenta, el número y los webhooks contra Twilio (lo mismo que el chequeo de cada 15 min). */
export function RefrescarTwilio({ connectionId }: { connectionId: string }) {
  const { run, pending } = useAction();
  return (
    <Button variant="outline" loading={pending} onClick={() => void run(() => postAccion(connectionId, "refresh", t("Check complete.")))}>
      {t("Check now")}
    </Button>
  );
}

/** Vuelve a apuntar los webhooks del número a solvershub (si alguien los cambió en la consola de Twilio). */
export function ReregistrarWebhooksTwilio({ connectionId }: { connectionId: string }) {
  const { run, pending } = useAction();
  return (
    <Button
      variant="ghost"
      size="sm"
      loading={pending}
      onClick={() => void run(() => postAccion(connectionId, "webhooks", t("Webhooks registered again.")))}
    >
      {t("Register again")}
    </Button>
  );
}
