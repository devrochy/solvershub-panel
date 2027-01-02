"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { FormFeedback } from "@/components/ui/form-feedback";
import { Select } from "@/components/ui/select";
import { useFormato } from "@/components/shell/formato";
import { formatDateTime } from "@/lib/format";
import { joinList, localizedList, t } from "@/lib/i18n";

/** Estado manual del método de pago en Meta: Meta no lo informa por API. */
const PAGO: { valor: string; etiqueta: string }[] = localizedList(() => [
  { valor: "", etiqueta: t("Unconfirmed") },
  { valor: "ok", etiqueta: t("It's already added") },
  { valor: "pending", etiqueta: t("In progress||tramite") },
  { valor: "failed", etiqueta: t("Meta rejected it") },
]);

type TokenInspect = {
  is_valid: boolean;
  never_expires: boolean;
  token_expires_at: string | null;
  has_whatsapp_scopes: boolean;
};

type TokenExtend = {
  token_expires_at: string | null;
};

function describirPermiso(info: TokenInspect, timeZone: string): string {
  const estado = info.is_valid ? t("The access permission works") : t("The access permission doesn't work");
  const vence = info.never_expires
    ? t("doesn't expire")
    : info.token_expires_at
      ? t("expires on {dateTime}", { dateTime: formatDateTime(info.token_expires_at, timeZone) })
      : t("has no expiration date");
  const permisos = info.has_whatsapp_scopes ? t("includes WhatsApp") : t("doesn't include WhatsApp");
  return `${joinList([estado, vence, permisos])}.`;
}

function useAccionDeMeta(connectionId: string) {
  const router = useRouter();
  const [status, setStatus] = useState<{ loading?: boolean; error?: string; success?: string }>({});

  async function enviar<T>(body: Record<string, unknown>): Promise<(T & { error?: string }) | null> {
    setStatus({ loading: true });
    const res = await fetch(`/api/meta/health/${connectionId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const json = (await res.json().catch(() => ({}))) as T & { error?: string };
    if (!res.ok) {
      setStatus({ error: json.error ?? t("Couldn't complete the action.") });
      return null;
    }
    return json;
  }

  return { status, setStatus, enviar, refrescar: () => router.refresh() };
}

/** Vuelve a revisar la cuenta con Meta: la acción principal de Salud. */
export function RevisarAhora({ connectionId }: { connectionId: string }) {
  const { status, setStatus, enviar, refrescar } = useAccionDeMeta(connectionId);
  async function revisar() {
    if (await enviar({ action: "diagnose" })) {
      setStatus({ success: t("Check complete.") });
      refrescar();
    }
  }
  return (
    <div className="flex flex-col items-end gap-1">
      <Button variant="outline" onClick={() => void revisar()} loading={status.loading}>
        {t("Check now")}
      </Button>
      <FormFeedback error={status.error} success={status.success} />
    </div>
  );
}

/** Renovar el permiso de acceso a Meta (el token) o ver hasta cuándo sirve. */
export function PermisoDeAcceso({ connectionId }: { connectionId: string }) {
  const { timeZone, fechaHora } = useFormato();
  const { status, setStatus, enviar, refrescar } = useAccionDeMeta(connectionId);
  async function renovar() {
    const json = await enviar<TokenExtend>({ action: "extend_token" });
    if (!json) return;
    setStatus({ success: t("Permission renewed: it now expires on {fechaHora}.", { fechaHora: json.token_expires_at ? fechaHora(json.token_expires_at) : "—" }) });
    refrescar();
  }
  async function consultar() {
    const json = await enviar<TokenInspect>({ action: "inspect_token" });
    if (json) setStatus({ success: describirPermiso(json, timeZone) });
  }
  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button variant="ghost" size="sm" onClick={() => void consultar()} disabled={status.loading}>
          {t("Consult")}
        </Button>
        <Button variant="outline" size="sm" onClick={() => void renovar()} disabled={status.loading}>
          {t("Renew")}
        </Button>
      </div>
      <FormFeedback error={status.error} success={status.success} />
    </div>
  );
}

/** El método de pago en Meta se marca a mano: Meta no lo informa. */
export function MetodoDePago({ connectionId, billingStatus }: { connectionId: string; billingStatus: string }) {
  const { status, setStatus, enviar, refrescar } = useAccionDeMeta(connectionId);
  const [valor, setValor] = useState(billingStatus);
  async function guardar(siguiente: string) {
    setValor(siguiente);
    if (await enviar({ action: "billing", manual_status: siguiente })) {
      setStatus({ success: t("Saved.") });
      refrescar();
    }
  }
  return (
    <div className="flex flex-col items-end gap-1">
      <Select
        aria-label={t("Payment method on Meta")}
        value={valor}
        onChange={(e) => void guardar(e.target.value)}
        disabled={status.loading}
        className="w-52"
      >
        {PAGO.map((p) => (
          <option key={p.valor || "sin"} value={p.valor}>
            {p.etiqueta}
          </option>
        ))}
      </Select>
      <FormFeedback error={status.error} success={status.success} />
    </div>
  );
}

/** Volver a conectar la cuenta para que Meta le envíe los mensajes (antes «Re-suscribir WABA»). */
export function VolverAConectar({ connectionId }: { connectionId: string }) {
  const { status, setStatus, enviar, refrescar } = useAccionDeMeta(connectionId);
  async function volver() {
    if (await enviar({ action: "resubscribe" })) {
      setStatus({ success: t("Done. Check again to confirm it.") });
      refrescar();
    }
  }
  return (
    <div className="flex flex-col items-start gap-1">
      <Button variant="ghost" size="sm" onClick={() => void volver()} disabled={status.loading}>
        {t("Connect again")}
      </Button>
      <FormFeedback error={status.error} success={status.success} />
    </div>
  );
}
