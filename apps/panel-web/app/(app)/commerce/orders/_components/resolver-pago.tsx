"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { FormFeedback } from "@/components/ui/form-feedback";
import { Textarea } from "@/components/ui/textarea";
import { DECISIONES_DE_PAGO, decisionesDePago, efectoDeLaDecision, explicacionDelPago, type DecisionDePago, type PagoPorResolver } from "@/lib/pago-por-resolver";
import { toast } from "@/lib/toast-store";
import { t } from "@/lib/i18n";

/**
 * Salidas de un pago que quedó por resolver (HU-TDA-06): llegó con el pedido cerrado o por otro monto, o el
 * pedido ya pagado se canceló. Cada decisión pide su motivo; el dinero se devuelve en la pasarela, no aquí.
 */
export function ResolverPago({ pedido }: { pedido: PagoPorResolver & { id: string } }) {
  const router = useRouter();
  const [decision, setDecision] = useState<DecisionDePago | null>(null);
  const [motivo, setMotivo] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const idMotivo = useId();
  const opciones = decisionesDePago(pedido);
  if (opciones.length === 0) return null;

  async function enviar(accion: DecisionDePago) {
    setError(null);
    setEnviando(true);
    try {
      const res = await fetch(`/api/pack/commerce/orders/${encodeURIComponent(pedido.id)}/payment-status`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ accion, nota: motivo.trim() }),
      });
      if (!res.ok) {
        const cuerpo = await res.json().catch(() => null);
        setError(cuerpo?.error ?? t("We couldn't save the decision. Try again."));
        return;
      }
      toast.success(DECISIONES_DE_PAGO[accion].hecho);
      setDecision(null);
      setMotivo("");
      router.refresh();
    } catch {
      setError(t("No connection to the server. Try again."));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="mt-3 flex flex-col gap-3">
      <p className="text-sm text-body">{explicacionDelPago(pedido)}</p>
      {decision === null ? (
        <div className="flex flex-wrap gap-2">
          {opciones.map((d, i) => (
            <Button key={d} type="button" variant={i === 0 ? "accent" : "outline"} className="min-h-11" onClick={() => setDecision(d)}>
              {DECISIONES_DE_PAGO[d].label}
            </Button>
          ))}
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <p className="text-sm text-text-soft">{efectoDeLaDecision(decision, pedido)}</p>
          <label htmlFor={idMotivo} className="text-sm font-medium text-headline">
            {t("Reason")}
          </label>
          <Textarea id={idMotivo} value={motivo} maxLength={300} onChange={(e) => setMotivo(e.target.value)} placeholder={DECISIONES_DE_PAGO[decision].ejemplo} />
          <div className="flex flex-wrap gap-2">
            <Button type="button" className="min-h-11" loading={enviando} disabled={!motivo.trim()} onClick={() => void enviar(decision)}>
              {DECISIONES_DE_PAGO[decision].label}
            </Button>
            <Button type="button" variant="ghost" className="min-h-11" disabled={enviando} onClick={() => setDecision(null)}>
              {t("Back")}
            </Button>
          </div>
        </div>
      )}
      <FormFeedback error={error} />
    </div>
  );
}
