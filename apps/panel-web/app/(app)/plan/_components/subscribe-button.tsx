"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { FormFeedback } from "@/components/ui/form-feedback";
import { t } from "@/lib/i18n";

/**
 * Inicia el pago de un plan y redirige al checkout del proveedor. Con el plan actual paga el
 * período que toca (HU-SH-04): si ya está pagado, el backend responde 409 «ya pagado» y el
 * mensaje se muestra tal cual.
 */
export function SubscribeButton({
  planId,
  label = t("Subscribe"),
  variant = "outline",
  className,
}: {
  planId: string;
  label?: string;
  variant?: "outline" | "accent";
  className?: string;
}) {
  const [state, setState] = useState<{ loading?: boolean; error?: string }>({});

  async function subscribe() {
    setState({ loading: true });
    const res = await fetch("/api/plan/subscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ plan_id: planId }),
    });
    const json = (await res.json().catch(() => ({}))) as { checkout_url?: string; error?: string };
    if (!res.ok || !json.checkout_url) {
      setState({ error: json.error ?? t("Couldn't open the payment. Try again.") });
      return;
    }
    window.location.href = json.checkout_url;
  }

  return (
    <div className={className ?? "flex flex-col gap-2"}>
      <Button variant={variant} onClick={() => void subscribe()} loading={state.loading}>
        {state.loading ? t("Opening the payment…") : label}
      </Button>
      <FormFeedback error={state.error} />
    </div>
  );
}
