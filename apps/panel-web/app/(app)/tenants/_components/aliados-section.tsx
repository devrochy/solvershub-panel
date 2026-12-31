"use client";

import { useEffect, useState } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import type { EstadoAliados } from "@/lib/aliados";
import { formatDate } from "@/lib/format";
import { useAction } from "@/lib/use-action";
import { t } from "@/lib/i18n";

type Lectura = { estado: EstadoAliados } | { error: string };

async function leer(url: string): Promise<Lectura> {
  const res = await fetch(url, { cache: "no-store" });
  const json = (await res.json().catch(() => ({}))) as EstadoAliados & { error?: string };
  return res.ok ? { estado: json } : { error: t("We couldn't check whether the business has partners. Reopen it in a moment.") };
}

/** Aliados (proveedores) del negocio (HU-CRM-03): solo el master los enciende o apaga. */
export function AliadosSection({ tenantId }: { tenantId: string }) {
  const url = `/api/pack/commerce/platform/tenants/${tenantId}/aliados`;
  const { run, pending } = useAction({ refresh: false });
  const [estado, setEstado] = useState<EstadoAliados | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let vigente = true;
    void leer(url).then((lectura) => {
      if (!vigente) return;
      if ("error" in lectura) setError(lectura.error);
      else setEstado(lectura.estado);
    });
    return () => {
      vigente = false;
    };
  }, [url]);

  async function cambiar(habilitado: boolean) {
    await run(async () => {
      const res = await fetch(url, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ habilitado }),
      });
      const json = (await res.json().catch(() => ({}))) as EstadoAliados & { error?: string };
      if (!res.ok) return { ok: false, status: res.status, error: json.error ?? t("Couldn't change partners.") };
      setEstado(json);
      return { ok: true, success: habilitado ? t("Partners turned on.") : t("Partners turned off.") };
    });
  }

  return (
    <section className="flex flex-col gap-2" aria-labelledby={`aliados-${tenantId}`}>
      <div className="flex items-center justify-between gap-3">
        <label id={`aliados-${tenantId}`} htmlFor={`aliados-sw-${tenantId}`} className="text-sm font-medium text-headline">
          {t("Partners (suppliers)")}
        </label>
        {estado && (
          <Switch
            id={`aliados-sw-${tenantId}`}
            checked={estado.habilitado}
            disabled={pending}
            onCheckedChange={(valor) => void cambiar(valor)}
          />
        )}
      </div>
      {error ? (
        <p role="status" className="text-sm text-body">{error}</p>
      ) : !estado ? (
        <div role="status" aria-busy="true" aria-label={t("Loading partners")} className="flex flex-col gap-2">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      ) : (
        <p className="text-xs text-body">
          {estado.en ? estado.por ? t("With partners on, the business sees “Partners” in Sales, the partner filter in Products, and the partner in promotions and in the CSV. Turning them off doesn't delete anything. Last change: {date} by {por}.", { date: formatDate(estado.en), por: estado.por }) : t("With partners on, the business sees “Partners” in Sales, the partner filter in Products, and the partner in promotions and in the CSV. Turning them off doesn't delete anything. Last change: {date}.", { date: formatDate(estado.en) }) : t("With partners on, the business sees “Partners” in Sales, the partner filter in Products, and the partner in promotions and in the CSV. Turning them off doesn't delete anything.")}
        </p>
      )}
    </section>
  );
}
