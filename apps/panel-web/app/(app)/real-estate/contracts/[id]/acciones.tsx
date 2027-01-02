"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm";
import { FormFeedback } from "@/components/ui/form-feedback";
import { BFF, mensajeDeError } from "@/lib/inmobiliario";
import { t } from "@/lib/i18n";

/** Marcar vigente (crea el cobro; si quedó sin cobro, reintenta) y terminar un contrato (HU-INMO-23). Son acciones humanas. */
export function Acciones({ id, estado, sinCobro }: { id: string; estado: string; sinCobro: boolean }) {
  const router = useRouter();
  const confirmar = useConfirm();
  const [estadoUi, setEstadoUi] = useState<{ cargando?: boolean; error?: string }>({});

  async function ejecutar(accion: "vigente" | "terminar", porDefecto: string) {
    setEstadoUi({ cargando: true });
    const res = await fetch(`${BFF}/contratos/${id}/${accion}`, { method: "POST" });
    if (!res.ok) {
      setEstadoUi({ error: mensajeDeError(await res.json().catch(() => null), porDefecto) });
      return;
    }
    setEstadoUi({});
    router.refresh();
  }

  async function vigente() {
    const ok = await confirmar({
      title: t("Mark the contract as in force?"),
      description: t("The monthly rent charge to the tenant is created. There can only be one contract in force per property."),
      confirmLabel: t("Mark as in force"),
    });
    if (ok) await ejecutar("vigente", t("Couldn't mark the contract as in force."));
  }

  async function terminar() {
    const ok = await confirmar({
      title: t("End the contract?"),
      description: t("The rent charge is canceled. This can't be undone."),
      confirmLabel: t("End contract"),
    });
    if (ok) await ejecutar("terminar", t("Couldn't end the contract."));
  }

  return (
    <section aria-label={t("Actions")} className="flex max-w-xl flex-col gap-3 rounded-lg border border-border-soft p-4">
      <div className="flex gap-2">
        {estado === "borrador" && (
          <Button onClick={vigente} disabled={estadoUi.cargando}>
            {t("Mark as in force")}
          </Button>
        )}
        {estado === "vigente" && sinCobro && (
          <Button onClick={() => ejecutar("vigente", t("Couldn't create the charge."))} disabled={estadoUi.cargando}>
            {t("Retry the charge")}
          </Button>
        )}
        {estado === "vigente" && (
          <Button variant="danger" onClick={terminar} disabled={estadoUi.cargando}>
            {t("End contract")}
          </Button>
        )}
      </div>
      <FormFeedback error={estadoUi.error} />
    </section>
  );
}
