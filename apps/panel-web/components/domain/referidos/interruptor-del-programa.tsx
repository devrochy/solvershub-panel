"use client";

import { useState, type FormEvent } from "react";
import { Power } from "lucide-react";
import { useRouter } from "next/navigation";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { FormFeedback } from "@/components/ui/form-feedback";
import { Textarea } from "@/components/ui/textarea";
import { MOTIVO_MAX, type ErrorDelBff } from "@/lib/referidos-plataforma";
import { toast } from "@/lib/toast-store";
import { t } from "@/lib/i18n";

/**
 * Interruptor del programa (HU-REF-12): encender o apagar con un motivo que queda en la auditoría. Apagar
 * congela todo sin perder estado: nadie nace ni califica y el cron no libera. Encender puede dar 409
 * (`no_se_puede_encender`) si el core no admite el abono: el mensaje del servidor se muestra tal cual.
 */
export function InterruptorDelPrograma({ activo }: { activo: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const accion = activo ? "apagar" : "encender";

  async function enviar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (enviando) return;
    if (!motivo.trim()) {
      setError(t("Give the reason: it's recorded in the audit log."));
      return;
    }
    setEnviando(true);
    setError(null);
    const res = await fetch(`/api/platform/referrals/program/${accion}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ motivo: motivo.trim() }),
    }).catch(() => null);
    setEnviando(false);
    if (!res) return setError(t("Couldn't reach the server."));
    if (!res.ok) {
      const json = (await res.json().catch(() => null)) as ErrorDelBff;
      return setError(json?.fields?.motivo ?? json?.error ?? t("Couldn't change the program."));
    }
    setOpen(false);
    toast.success(activo ? t("Program turned off.") : t("Program turned on."));
    router.refresh();
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <Badge variant={activo ? "success" : "neutral"}>{activo ? t("On||encendido") : t("Off||apagado")}</Badge>
      <Button
        type="button"
        variant={activo ? "outline" : "accent"}
        onClick={() => {
          setMotivo("");
          setError(null);
          setOpen(true);
        }}
      >
        <Power className="h-4 w-4" aria-hidden />
        {activo ? t("Turn off program") : t("Turn on program")}
      </Button>
      <Dialog open={open} onOpenChange={(v) => !enviando && setOpen(v)}>
        <DialogContent
          title={activo ? t("Turn off the referral program?") : t("Turn on the referral program?")}
          description={
            activo
              ? t("No referrals are created or qualify, and the cron doesn't release credits. Pending referrals keep their status and resume when it's turned on.")
              : t("Businesses start registering referrals, qualifying, and receiving gift credits.")
          }
        >
          <form onSubmit={enviar} className="flex flex-col gap-4">
            <Field label={t("Reason")} htmlFor="ref-interruptor-motivo" required help={t("It's recorded in the audit log.")}>
              <Textarea id="ref-interruptor-motivo" value={motivo} maxLength={MOTIVO_MAX} onChange={(e) => setMotivo(e.target.value)} />
            </Field>
            <FormFeedback error={error} />
            <div className="flex justify-end gap-2">
              <DialogClose asChild>
                <Button type="button" variant="ghost" disabled={enviando}>
                  {t("Cancel")}
                </Button>
              </DialogClose>
              <Button type="submit" variant={activo ? "danger" : "accent"} loading={enviando} disabled={enviando}>
                {activo ? t("Turn off") : t("Turn on")}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
