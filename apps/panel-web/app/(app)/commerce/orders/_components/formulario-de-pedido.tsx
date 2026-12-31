"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { FormFeedback } from "@/components/ui/form-feedback";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { t } from "@/lib/i18n";
import { toast } from "@/lib/toast-store";
import type { ClaveDeIntento } from "@/lib/use-clave-de-intento";

/** Diálogo que registra algo en un pedido una sola vez: cobro, cancelación o devolución. */
export function FormularioDePedido({
  titulo,
  descripcion,
  ruta,
  cuerpo,
  falta,
  enviar,
  destructivo = false,
  hecho,
  clave,
  alCerrar,
  children,
}: {
  titulo: string;
  descripcion?: string;
  /** Después de `/orders/{id}/`. */
  ruta: string;
  cuerpo: unknown;
  /** Qué falta por llenar; `null` si ya se puede enviar. */
  falta: string | null;
  enviar: string;
  destructivo?: boolean;
  hecho: string;
  /** De quien abre el diálogo (`useClaveDeIntento`): sobrevive a cerrarlo tras un corte de red. */
  clave: ClaveDeIntento;
  alCerrar: () => void;
  children: ReactNode;
}) {
  const router = useRouter();
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function guardar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // El diálogo vive dentro del cajón: en React el envío subiría también a un formulario de afuera.
    event.stopPropagation();
    if (enviando) return;
    if (falta) return setError(falta);
    setError(null);
    setEnviando(true);
    try {
      const contenido = JSON.stringify(cuerpo);
      const res = await fetch(`/api/pack/commerce/orders/${ruta}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": clave.para(contenido) },
        body: contenido,
      });
      if (res.ok) {
        clave.soltar();
        toast.success(hecho);
        alCerrar();
        router.refresh();
        return;
      }
      const json = (await res.json().catch(() => null)) as { error?: unknown } | null;
      const mensaje = typeof json?.error === "string" && json.error ? json.error : t("We couldn't save it. Try again.");
      if (res.status === 409) {
        // El pedido cambió mientras tanto: se cierra para mostrarlo como quedó.
        toast.error(mensaje);
        alCerrar();
        router.refresh();
        return;
      }
      setError(mensaje);
      // Datos que ya no valen (otra persona devolvió antes): el diálogo sigue abierto, con lo que queda al día.
      if (res.status === 400) router.refresh();
    } catch {
      setError(t("No connection to the server. Try again."));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && !enviando && alCerrar()}>
      <DialogContent title={titulo} description={descripcion} className="max-w-md">
        <form onSubmit={(e) => void guardar(e)} className="flex flex-col gap-4">
          {children}
          <FormFeedback error={error} />
          <div className="mt-2 flex flex-wrap justify-end gap-2">
            <Button type="button" variant="outline" className="min-h-11" disabled={enviando} onClick={alCerrar}>
              {t("Back")}
            </Button>
            <Button type="submit" variant={destructivo ? "danger" : "accent"} className="min-h-11" loading={enviando} disabled={falta !== null}>
              {enviar}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export type Motivo<M extends string> = { motivo: M | ""; nota: string };

export function faltaElMotivo(m: Motivo<string>): string | null {
  if (!m.motivo) return t("Choose the reason.");
  return m.motivo === "otro" && !m.nota.trim() ? t("Enter the reason.") : null;
}

export const cuerpoDelMotivo = (m: Motivo<string>) => ({ motivo: m.motivo, ...(m.nota.trim() ? { nota: m.nota.trim() } : {}) });

/** El motivo del catálogo y su nota, obligatoria con «Otro». */
export function CamposDeMotivo<M extends string>({
  id,
  motivos,
  valor,
  onChange,
}: {
  id: string;
  motivos: Record<M, string>;
  valor: Motivo<M>;
  onChange: (m: Motivo<M>) => void;
}) {
  const otro = valor.motivo === "otro";
  return (
    <>
      <Field label={t("Reason")} htmlFor={`${id}-motivo`} required>
        <Select id={`${id}-motivo`} value={valor.motivo} onChange={(e) => onChange({ ...valor, motivo: e.target.value as M })}>
          <option value="">{t("Choose a reason…")}</option>
          {(Object.entries(motivos) as [M, string][]).map(([m, etiqueta]) => (
            <option key={m} value={m}>
              {etiqueta}
            </option>
          ))}
        </Select>
      </Field>
      <Field label={otro ? t("What happened?") : t("Note (optional)")} htmlFor={`${id}-nota`} required={otro}>
        <Textarea id={`${id}-nota`} value={valor.nota} maxLength={300} onChange={(e) => onChange({ ...valor, nota: e.target.value })} />
      </Field>
    </>
  );
}

/** La factura no se toca desde aquí: hay que decirlo antes de confirmar. */
export function AvisoDeFactura() {
  return (
    <p className="rounded-md border border-border p-3 text-sm text-body">
      {t("This order already has an invoice and it won't change. Issue the credit note in your invoicing provider.")}
    </p>
  );
}
