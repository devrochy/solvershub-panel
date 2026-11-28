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
      setError(`Escribe el motivo (mínimo ${MOTIVO_MIN_ANULAR} caracteres).`);
      return;
    }
    enCurso.current = true;
    setEnviando(true);
    setError(null);
    const res = await fetch(`/api/platform/referidos/${id}/anular`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ motivo: motivo.trim() }),
    }).catch(() => null);
    enCurso.current = false;
    setEnviando(false);
    if (!res) return setError("No se pudo contactar el servidor.");
    if (res.ok) {
      setOpen(false);
      toast.success(`Referido de ${referido} anulado.`);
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
      <Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)} aria-label={`Anular el referido ${referido}`}>
        <Ban className="h-4 w-4" aria-hidden />
        Anular
      </Button>
      <DialogContent
        title="Anular referido"
        description={`«${referido}» (referido por ${referidor}) no recibirá créditos, ni él ni quien lo refirió. No se puede deshacer.`}
      >
        <form onSubmit={enviar} className="flex flex-col gap-4">
          <Field label="Motivo" htmlFor={`ref-anular-${id}`} required help="Queda en la auditoría; el cliente solo ve un motivo genérico.">
            <Textarea id={`ref-anular-${id}`} value={motivo} maxLength={MOTIVO_MAX} onChange={(e) => setMotivo(e.target.value)} />
          </Field>
          <FormFeedback error={error} />
          <div className="flex justify-end gap-2">
            <DialogClose asChild>
              <Button type="button" variant="ghost" disabled={enviando}>
                Cancelar
              </Button>
            </DialogClose>
            <Button type="submit" variant="danger" loading={enviando} disabled={enviando}>
              Anular referido
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
