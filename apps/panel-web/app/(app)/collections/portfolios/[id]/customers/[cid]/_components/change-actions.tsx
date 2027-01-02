"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { FormFeedback } from "@/components/ui/form-feedback";
import { Input } from "@/components/ui/input";
import { campoLegible } from "@/lib/cobranza/presentacion";
import { t, tr } from "@/lib/i18n";

type Cambio = {
  id: string;
  campos_propuestos: Record<string, unknown>;
  estado: string;
  solicitado_por: string;
  fecha: string;
};

/** Cambios propuestos por los gestores: aprobar (aplica) o rechazar (con motivo). */
export function ChangeActions({ cambios, puedeDecidir }: { cambios: Cambio[]; puedeDecidir: boolean }) {
  const router = useRouter();
  const [status, setStatus] = useState<{ loading?: string; error?: string; success?: string }>({});
  const [rechazando, setRechazando] = useState<string>();
  const [motivo, setMotivo] = useState("");

  if (cambios.length === 0) {
    return null;
  }

  async function decidir(id: string, decision: "aprobar" | "rechazar") {
    setStatus({ loading: id });
    const res = await fetch(`/api/pack/cobranza/client-changes/${id}/decision`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ decision, motivo: decision === "rechazar" ? motivo : "" }),
    });
    setStatus({});
    if (!res.ok) {
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      setStatus({ error: json.error ?? t("Couldn't process the change.") });
      return;
    }
    setRechazando(undefined);
    setMotivo("");
    setStatus({ success: decision === "aprobar" ? t("Change approved and applied.") : t("Change rejected.") });
    router.refresh();
  }

  return (
    <section aria-label={t("Changes to approve")} className="flex flex-col gap-2">
      <FormFeedback error={status.error} success={status.success} />
      {cambios.map((cambio) => {
        const propuesta = Object.entries(cambio.campos_propuestos)
          .map(([campo, valor]) => t("{campo} to {valor}", { campo: campoLegible(campo), valor: String(valor) }))
          .join(", ");
        const ocupado = status.loading === cambio.id;
        return (
          <div
            key={cambio.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-status-warning-border bg-status-warning-bg px-4 py-3 text-sm text-headline"
          >
            <p>
              {tr("<0>{solicitado_por}</0> proposes changing {propuesta}", { solicitado_por: cambio.solicitado_por || t("A collector"), propuesta }, [(dentro) => <strong className="font-semibold">{dentro}</strong>])}
            </p>
            {!puedeDecidir ? null : rechazando === cambio.id ? (
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  aria-label={t("Rejection reason")}
                  className="w-56"
                  onChange={(e) => setMotivo(e.target.value)}
                  placeholder={t("Rejection reason")}
                  value={motivo}
                />
                <Button variant="ghost" onClick={() => setRechazando(undefined)}>
                  {t("Cancel")}
                </Button>
                <Button variant="outline" disabled={ocupado} onClick={() => void decidir(cambio.id, "rechazar")}>
                  {ocupado ? t("Declining…") : t("Confirm rejection")}
                </Button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Button variant="ghost" onClick={() => setRechazando(cambio.id)}>
                  {t("Decline")}
                </Button>
                <Button variant="outline" disabled={ocupado} onClick={() => void decidir(cambio.id, "aprobar")}>
                  {ocupado ? t("Approving…") : t("Approve")}
                </Button>
              </div>
            )}
          </div>
        );
      })}
    </section>
  );
}
