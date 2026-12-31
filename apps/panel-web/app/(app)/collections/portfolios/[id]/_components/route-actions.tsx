"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { FormFeedback } from "@/components/ui/form-feedback";
import { mensajeDeRuta, mensajeDeUbicar, type PlanDeRuta, type ResultadoDeUbicar } from "@/lib/cobranza/ubicacion";
import { t } from "@/lib/i18n";

/** Optimiza el trayecto del día (vecino más cercano) y guarda el plan. */
export function RouteOptimizeButton({ portfolioId }: { portfolioId: string }) {
  const router = useRouter();
  const [status, setStatus] = useState<{ loading?: boolean; error?: string; success?: string; aviso?: string }>({});

  async function optimizar() {
    setStatus({ loading: true });
    const res = await fetch(`/api/pack/cobranza/portfolios/${portfolioId}/route/optimize`, {
      method: "POST",
    });
    const json = (await res.json().catch(() => ({}))) as PlanDeRuta & { error?: string };
    if (!res.ok) {
      setStatus({ error: json.error ?? t("Couldn't optimize the route.") });
      return;
    }
    const { exito, aviso } = mensajeDeRuta(json);
    setStatus({ success: exito, aviso });
    router.refresh();
  }

  async function ubicarPendientes() {
    setStatus({ loading: true });
    const res = await fetch(`/api/pack/cobranza/portfolios/${portfolioId}/clients/geolocate`, {
      method: "POST",
    });
    const json = (await res.json().catch(() => ({}))) as ResultadoDeUbicar & { error?: string };
    if (!res.ok) {
      setStatus({ error: json.error ?? t("Couldn't locate the customers.") });
      return;
    }
    setStatus({ success: mensajeDeUbicar(json) });
    router.refresh();
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button disabled={status.loading} onClick={ubicarPendientes} variant="outline">
        {t("Locate pending customers")}
      </Button>
      <Button disabled={status.loading} onClick={optimizar} variant="outline">
        {status.loading ? t("Working…") : t("Optimize route")}
      </Button>
      <FormFeedback error={status.error} success={status.success} />
      {status.aviso && <p className="text-sm text-muted-foreground">{status.aviso}</p>}
    </div>
  );
}
