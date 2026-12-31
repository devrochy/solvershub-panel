"use client";

import { useState, type FormEvent } from "react";
import { Landmark } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { PagoRegistradoOut } from "@/lib/api/types";
import { descripcionDeRegistroDePago, mensajeDePagoRegistrado } from "@/lib/suscripciones-admin";
import { useAction } from "@/lib/use-action";
import { t } from "@/lib/i18n";

/**
 * Registra que el cliente pagó un cobro por transferencia (HU-SUB-26). Pide la referencia
 * (número de comprobante o texto) para poder conciliar con el extracto; el servidor marca el
 * cobro pagado, reactiva la suscripción y deja la acción en la auditoría con el usuario.
 */
export function RegistrarPago({
  cargo,
  cliente,
  boton = "outline",
  abierto: abiertoFuera,
  onAbierto,
}: {
  cargo: { id: string; periodo: string; monto: number; moneda?: string | null };
  cliente: string;
  /** `accent` cuando es la acción principal de la ficha; `ninguno` cuando lo abre un menú (SUS-08). */
  boton?: "accent" | "outline" | "ninguno";
  abierto?: boolean;
  onAbierto?: (abierto: boolean) => void;
}) {
  const [abiertoPropio, setAbiertoPropio] = useState(false);
  const abierto = abiertoFuera ?? abiertoPropio;
  const setAbierto = onAbierto ?? setAbiertoPropio;
  const [referencia, setReferencia] = useState("");
  const { run, pending } = useAction();
  const valida = referencia.trim().length >= 3;

  async function registrar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!valida) return;
    const ok = await run(async () => {
      const res = await fetch(`/api/pack/pack_subscriptions/cargos/${cargo.id}/registrar-pago`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ referencia: referencia.trim() }),
      });
      if (!res.ok) {
        const json = (await res.json().catch(() => ({}))) as { error?: string };
        return { ok: false, status: res.status, error: json.error ?? t("Couldn't record the payment.") };
      }
      return { ok: true, success: mensajeDePagoRegistrado((await res.json()) as PagoRegistradoOut) };
    });
    if (ok) {
      setAbierto(false);
      setReferencia("");
    }
  }

  return (
    <>
      {boton !== "ninguno" && (
        <Button
          type="button"
          variant={boton}
          size={boton === "accent" ? "default" : "sm"}
          aria-label={t("Record bank transfer payment from {cliente}", { cliente })}
          onClick={() => setAbierto(true)}
          disabled={pending}
        >
          <Landmark className="h-4 w-4" aria-hidden />
          {t("Record payment")}
        </Button>
      )}
      <Dialog open={abierto} onOpenChange={setAbierto}>
        <DialogContent title={t("Record bank transfer payment")} description={descripcionDeRegistroDePago(cargo, cliente)}>
          <form onSubmit={registrar} className="flex flex-col gap-4">
            <Field
              label={t("Transfer reference")}
              htmlFor={`referencia-${cargo.id}`}
              help={t("Receipt number or a text that identifies it (at least 3 characters).")}
              required
            >
              <Input
                id={`referencia-${cargo.id}`}
                value={referencia}
                onChange={(e) => setReferencia(e.target.value)}
                maxLength={120}
                autoComplete="off"
                required
              />
            </Field>
            <div className="flex items-center gap-3">
              <Button type="submit" disabled={!valida || pending}>
                {pending ? t("Recording…") : t("Record payment")}
              </Button>
              <Button type="button" variant="outline" onClick={() => setAbierto(false)} disabled={pending}>
                {t("Cancel")}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
