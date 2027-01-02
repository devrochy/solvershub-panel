"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm";
import { Field } from "@/components/ui/field";
import { FormFeedback } from "@/components/ui/form-feedback";
import { Textarea } from "@/components/ui/textarea";
import { BFF, mensajeDeError } from "@/lib/inmobiliario";
import { t } from "@/lib/i18n";

/** Aprobar o rechazar una captación (HU-INMO-11). Son acciones humanas: el asistente no las ve. */
export function Resolver({ captacionId, duplicados }: { captacionId: string; duplicados: number }) {
  const router = useRouter();
  const confirmar = useConfirm();
  const [rechazando, setRechazando] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [estado, setEstado] = useState<{ cargando?: boolean; error?: string }>({});

  async function aprobar() {
    const ok = await confirmar({
      title: t("Approve this listing intake?"),
      description:
        duplicados ? t("There are {duplicados} properties within 30 m: check that this isn't a duplicate. The property is created as a draft with its photos; you publish it when it's ready.", { duplicados }) : t("The property is created as a draft with its photos; you publish it when it's ready."),
      confirmLabel: t("Approve"),
    });
    if (!ok) return;
    setEstado({ cargando: true });
    const res = await fetch(`${BFF}/captaciones/${captacionId}/aprobar`, { method: "POST" });
    const json = (await res.json().catch(() => null)) as { inmueble_id?: string } | null;
    if (!res.ok || !json?.inmueble_id) {
      setEstado({ error: mensajeDeError(json, t("Couldn't approve the listing intake.")) });
      return;
    }
    router.push(`/real-estate/inventory/${json.inmueble_id}`);
  }

  async function rechazar() {
    if (!motivo.trim()) {
      setEstado({ error: t("Enter the reason for rejection.") });
      return;
    }
    setEstado({ cargando: true });
    const res = await fetch(`${BFF}/captaciones/${captacionId}/rechazar`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ motivo: motivo.trim() }),
    });
    if (!res.ok) {
      setEstado({ error: mensajeDeError(await res.json().catch(() => null), t("Couldn't reject the listing intake.")) });
      return;
    }
    router.push("/real-estate/listings-intake");
    router.refresh();
  }

  return (
    <section aria-label={t("Resolve")} className="flex max-w-xl flex-col gap-3 rounded-lg border border-border-soft p-4">
      {rechazando ? (
        <>
          <Field label={t("Rejection reason")} htmlFor="motivo" required>
            <Textarea id="motivo" value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={500} />
          </Field>
          <div className="flex gap-2">
            <Button variant="danger" onClick={rechazar} disabled={estado.cargando}>
              {t("Reject intake")}
            </Button>
            <Button variant="outline" onClick={() => setRechazando(false)} disabled={estado.cargando}>
              {t("Cancel")}
            </Button>
          </div>
        </>
      ) : (
        <div className="flex gap-2">
          <Button onClick={aprobar} disabled={estado.cargando}>
            {t("Approve")}
          </Button>
          <Button variant="outline" onClick={() => setRechazando(true)} disabled={estado.cargando}>
            {t("Decline")}
          </Button>
        </div>
      )}
      <FormFeedback error={estado.error} />
    </section>
  );
}
