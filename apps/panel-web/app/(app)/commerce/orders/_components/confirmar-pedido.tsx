"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { FormFeedback } from "@/components/ui/form-feedback";
import { Textarea } from "@/components/ui/textarea";
import type { Order } from "@/lib/api/types";
import { explicacionDeConfirmar } from "@/lib/confirmar-pedido";
import { toast } from "@/lib/toast-store";
import { useAction } from "@/lib/use-action";
import { t } from "@/lib/i18n";

/** «Confirmar pedido», o «Reabrir y confirmar» si venció. Si alguien llegó antes, la pantalla se pone al día. */
export function BotonConfirmar({
  pedido,
  variant = "accent",
  className,
}: {
  pedido: Pick<Order, "id" | "public_order_number" | "can_reopen_and_confirm">;
  variant?: "accent" | "outline";
  className?: string;
}) {
  const router = useRouter();
  const { run, pending } = useAction();
  const reabrir = Boolean(pedido.can_reopen_and_confirm);
  const texto = reabrir ? t("Reopen and confirm") : t("Confirm order");

  const confirmar = () =>
    run(async () => {
      const res = await fetch(`/api/pack/commerce/orders/${encodeURIComponent(pedido.id)}/confirm`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reabrir }),
      });
      if (res.ok) return { ok: true, success: t("{public_order_number}: confirmed. You can ship it now.", { public_order_number: pedido.public_order_number }) };
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (res.status === 409) router.refresh();
      return { ok: false, status: res.status, error: json.error ?? t("Couldn't confirm the order.") };
    });

  return (
    <Button
      type="button"
      size={variant === "outline" ? "sm" : undefined}
      variant={variant}
      loading={pending}
      className={className}
      aria-label={variant === "outline" ? `${texto}: ${pedido.public_order_number}` : undefined}
      onClick={() => void confirmar()}
    >
      {texto}
    </Button>
  );
}

/** Qué se espera del negocio y la salida de rechazarlo, que pide su motivo. Confirmar es el botón principal del cajón. */
export function PorConfirmar({ pedido }: { pedido: Order }) {
  const router = useRouter();
  const idMotivo = useId();
  const [rechazando, setRechazando] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function rechazar() {
    setError(null);
    setEnviando(true);
    try {
      const res = await fetch(`/api/pack/commerce/orders/${encodeURIComponent(pedido.id)}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "cancelado", motivo: motivo.trim() }),
      });
      if (!res.ok) {
        const cuerpo = await res.json().catch(() => null);
        setError(cuerpo?.error ?? t("We couldn't reject the order. Try again."));
        if (res.status === 409) router.refresh();
        return;
      }
      toast.success(t("{public_order_number}: rejected. Its products went back to inventory.", { public_order_number: pedido.public_order_number }));
      router.refresh();
    } catch {
      setError(t("No connection to the server. Try again."));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-body">{explicacionDeConfirmar(pedido)}</p>
      {pedido.awaiting_confirmation && !rechazando && (
        <Button type="button" variant="outline" className="min-h-11 self-start" onClick={() => setRechazando(true)}>
          {t("Reject order")}
        </Button>
      )}
      {pedido.awaiting_confirmation && rechazando && (
        <div className="flex flex-col gap-2">
          <p className="text-sm text-text-soft">{t("The order is canceled and its products go back to inventory.")}</p>
          <label htmlFor={idMotivo} className="text-sm font-medium text-headline">
            {t("Reason")}
          </label>
          <Textarea
            id={idMotivo}
            value={motivo}
            maxLength={300}
            onChange={(e) => setMotivo(e.target.value)}
            placeholder={t("For example: we don't deliver to that area.")}
          />
          <div className="flex flex-wrap gap-2">
            <Button type="button" className="min-h-11" loading={enviando} disabled={!motivo.trim()} onClick={() => void rechazar()}>
              {t("Reject order")}
            </Button>
            <Button type="button" variant="ghost" className="min-h-11" disabled={enviando} onClick={() => setRechazando(false)}>
              {t("Back")}
            </Button>
          </div>
        </div>
      )}
      <FormFeedback error={error} />
    </div>
  );
}
