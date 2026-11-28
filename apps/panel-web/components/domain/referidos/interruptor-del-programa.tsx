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
      setError("Indica el motivo: queda en la auditoría.");
      return;
    }
    setEnviando(true);
    setError(null);
    const res = await fetch(`/api/platform/referidos/programa/${accion}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ motivo: motivo.trim() }),
    }).catch(() => null);
    setEnviando(false);
    if (!res) return setError("No se pudo contactar el servidor.");
    if (!res.ok) {
      const json = (await res.json().catch(() => null)) as ErrorDelBff;
      return setError(json?.fields?.motivo ?? json?.error ?? "No se pudo cambiar el programa.");
    }
    setOpen(false);
    toast.success(activo ? "Programa apagado." : "Programa encendido.");
    router.refresh();
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <Badge variant={activo ? "success" : "neutral"}>{activo ? "Encendido" : "Apagado"}</Badge>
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
        {activo ? "Apagar programa" : "Encender programa"}
      </Button>
      <Dialog open={open} onOpenChange={(v) => !enviando && setOpen(v)}>
        <DialogContent
          title={activo ? "¿Apagar el programa de referidos?" : "¿Encender el programa de referidos?"}
          description={
            activo
              ? "Nadie nace ni califica y el cron no libera créditos. Los referidos en espera conservan su estado y se retoman al encender."
              : "Los negocios empiezan a registrar referidos, a calificar y a recibir créditos de regalo."
          }
        >
          <form onSubmit={enviar} className="flex flex-col gap-4">
            <Field label="Motivo" htmlFor="ref-interruptor-motivo" required help="Queda en la auditoría.">
              <Textarea id="ref-interruptor-motivo" value={motivo} maxLength={MOTIVO_MAX} onChange={(e) => setMotivo(e.target.value)} />
            </Field>
            <FormFeedback error={error} />
            <div className="flex justify-end gap-2">
              <DialogClose asChild>
                <Button type="button" variant="ghost" disabled={enviando}>
                  Cancelar
                </Button>
              </DialogClose>
              <Button type="submit" variant={activo ? "danger" : "accent"} loading={enviando} disabled={enviando}>
                {activo ? "Apagar" : "Encender"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
