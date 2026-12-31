"use client";

import { useRef, useState, type FormEvent } from "react";
import { Ban } from "lucide-react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { FormFeedback } from "@/components/ui/form-feedback";
import { Textarea } from "@/components/ui/textarea";
import { MOTIVO_MAX, MOTIVO_MIN_ANULAR, mensajeDeAnulacion, type ErrorDelBff } from "@/lib/referidos-plataforma";
import { toast } from "@/lib/toast-store";
import { t } from "@/lib/i18n";

/**
 * Anular un referido `atribuido` o `en_espera` con motivo (HU-REF-12). El servidor es idempotente por estado;
 * si ya se otorgó responde 409 `ya_otorgado` y el diálogo lo explica en palabras y refresca la bandeja.
 */
export function AnularReferido({ id, referido, referidor }: { id: string; referido: string; referidor: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const enCurso = useRef(false);

  async function enviar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (enCurso.current) return;
    if (motivo.trim().length < MOTIVO_MIN_ANULAR) {
      setError(t("Enter the reason (at least {MOTIVO_MIN_ANULAR} characters).", { MOTIVO_MIN_ANULAR }));
      return;
    }
    enCurso.current = true;
    setEnviando(true);
    setError(null);
    const res = await fetch(`/api/platform/referrals/${id}/void`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ motivo: motivo.trim() }),
    }).catch(() => null);
    enCurso.current = false;
    setEnviando(false);
    if (!res) return setError(t("Couldn't reach the server."));
    if (res.ok) {
      setOpen(false);
      toast.success(t("Referral of {referido} voided.", { referido }));
      router.refresh();
      return;
    }
    const { mensaje, recargar } = mensajeDeAnulacion(res.status, (await res.json().catch(() => null)) as ErrorDelBff);
    setError(mensaje);
    if (recargar) router.refresh();
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (enviando) return;
        if (v) {
          setMotivo("");
          setError(null);
        }
        setOpen(v);
      }}
    >
      <Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)} aria-label={t("Void the referral of {referido}", { referido })}>
        <Ban className="h-4 w-4" aria-hidden />
        {t("Void")}
      </Button>
      <DialogContent
        title={t("Void referral")}
        description={t("“{referido}” (referred by {referidor}) won't receive credits, neither they nor whoever referred them. This can't be undone.", { referido, referidor })}
      >
        <form onSubmit={enviar} className="flex flex-col gap-4">
          <Field label={t("Reason")} htmlFor={`ref-anular-${id}`} required help={t("It's recorded in the audit log; the customer only sees a generic reason.")}>
            <Textarea id={`ref-anular-${id}`} value={motivo} maxLength={MOTIVO_MAX} onChange={(e) => setMotivo(e.target.value)} />
          </Field>
          <FormFeedback error={error} />
          <div className="flex justify-end gap-2">
            <DialogClose asChild>
              <Button type="button" variant="ghost" disabled={enviando}>
                {t("Cancel")}
              </Button>
            </DialogClose>
            <Button type="submit" variant="danger" loading={enviando} disabled={enviando}>
              {t("Void referral")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
