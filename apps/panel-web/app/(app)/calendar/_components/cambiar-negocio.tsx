"use client";

import { Button } from "@/components/ui/button";
import { useAction } from "@/lib/use-action";
import { t, tr } from "@/lib/i18n";

/**
 * Aviso cuando la app abrió el calendario para un negocio distinto del activo del panel.
 * El cambio va por POST a `/api/tenant` (valida el acceso antes de fijar la cookie), no
 * por el GET del enlace: abrir una URL nunca cambia el negocio.
 */
export function CambiarNegocioAviso({
  tenantId,
  actual,
}: {
  tenantId: string;
  actual: string | null;
}) {
  const { run, pending } = useAction();

  async function cambiar() {
    await run(async () => {
      const res = await fetch("/api/tenant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tenantId }),
      });
      if (!res.ok) {
        const json = (await res.json().catch(() => null)) as { error?: string } | null;
        return { ok: false, error: json?.error ?? t("Couldn't switch businesses.") };
      }
      return { ok: true, success: t("Business switched.") };
    });
  }

  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-warning p-4 text-sm"
    >
      <p className="text-body">
        {tr("The app opened another business's calendar, but here you're in <0>{actual}</0>. Switch businesses before connecting Google: the account is saved to the active business.", { actual: actual ?? t("another business") }, [(dentro) => <span className="text-headline">{dentro}</span>])}
      </p>
      <Button size="sm" onClick={() => void cambiar()} disabled={pending}>
        {pending ? t("Switching…") : t("Switch to the app's business")}
      </Button>
    </div>
  );
}
