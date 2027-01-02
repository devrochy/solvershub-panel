"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { Trash2, X } from "lucide-react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { FormFeedback } from "@/components/ui/form-feedback";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { formatCop, formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { localized, t } from "@/lib/i18n";

type Cuota = { id: string; numero: number; valor: number; vence: string; estatus: string };

const ESTATUS: Record<string, string> = localized(() => ({
  pendiente: t("Pending"),
  pagada: t("Paid||pagada"),
  atrasada: t("Late"),
  parcial: t("Partial"),
}));

/** Edición y borrado de una cuota del plan (paridad con el clásico). */
export function InstallmentEditor({
  installment,
  trigger,
}: {
  installment: Cuota;
  trigger: ReactNode;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  const [status, setStatus] = useState<{ loading?: boolean; error?: string }>({});

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setStatus({ loading: true });
    const res = await fetch(`/api/pack/cobranza/installments/${installment.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        valor: Number(data.get("valor") ?? 0),
        vence: String(data.get("vence") ?? ""),
        estatus: String(data.get("estatus") ?? "pendiente"),
      }),
    });
    setStatus({ loading: false });
    if (!res.ok) {
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      setStatus({ error: json.error ?? t("Couldn't save the installment.") });
      return;
    }
    setOpen(false);
    router.refresh();
  }

  async function eliminar() {
    setStatus({ loading: true });
    const res = await fetch(`/api/pack/cobranza/installments/${installment.id}`, {
      method: "DELETE",
    });
    setStatus({ loading: false });
    if (!res.ok) {
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      setStatus({ error: json.error ?? t("Couldn't delete the installment.") });
      return;
    }
    setOpen(false);
    router.refresh();
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent
        title={t("Installment #{numero}", { numero: installment.numero })}
        description={t("Adjust the amount, due date or status; you can also remove it from the schedule.")}
      >
        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t("Value")} htmlFor="valor">
              <Input
                id="valor"
                name="valor"
                type="number"
                min={1}
                step="0.01"
                defaultValue={installment.valor}
                required
              />
            </Field>
            <Field label={t("Due")} htmlFor="vence">
              <Input id="vence" name="vence" type="date" defaultValue={installment.vence} required />
            </Field>
          </div>
          <Field label={t("Status")} htmlFor="estatus">
            <Select id="estatus" name="estatus" defaultValue={installment.estatus}>
              {Object.entries(ESTATUS).map(([valor, etiqueta]) => (
                <option key={valor} value={valor}>
                  {etiqueta}
                </option>
              ))}
            </Select>
          </Field>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" disabled={status.loading}>
              {status.loading ? t("Saving…") : t("Save installment")}
            </Button>
            {confirmando ? (
              <>
                <Button
                  className="text-status-danger-fg"
                  disabled={status.loading}
                  onClick={eliminar}
                  type="button"
                  variant="outline"
                >
                  {status.loading ? "…" : t("Confirm deletion")}
                </Button>
                <Button onClick={() => setConfirmando(false)} type="button" aria-label={t("Cancel")} size="icon" title={t("Cancel")} variant="outline"><X className="h-4 w-4" aria-hidden /></Button>
              </>
            ) : (
              <Button
                aria-label={t("Delete installment")}
                onClick={() => setConfirmando(true)}
                size="icon"
                title={t("Delete installment")}
                type="button"
                variant="ghost"
              >
                <Trash2 className="h-4 w-4 text-status-danger-fg" aria-hidden />
              </Button>
            )}
          </div>
          <FormFeedback error={status.error} />
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Una cuota del plan: su estado va en texto y en color, y al tocarla se edita (con permiso de escritura en Clientes). */
export function CuotaDelPlan({ cuota, puedeEditar }: { cuota: Cuota; puedeEditar: boolean }) {
  const pagada = cuota.estatus === "pagada";
  const atrasada = cuota.estatus === "atrasada";
  const clase = cn(
    "flex min-h-15 flex-col gap-0.5 rounded-md border px-2.5 py-2 text-left text-xs text-body",
    pagada && "border-status-success-border bg-status-success-bg",
    atrasada && "border-status-danger-border bg-status-danger-bg",
    !pagada && !atrasada && "border-border-soft",
  );
  const contenido = (
    <>
      <span>{t("Installment {numero}", { numero: cuota.numero })}</span>
      <span className="text-sm font-semibold tabular-nums text-headline">{formatCop(cuota.valor)}</span>
      <span>{pagada || atrasada || cuota.estatus === "parcial" ? ESTATUS[cuota.estatus] : formatDate(cuota.vence)}</span>
    </>
  );
  if (!puedeEditar) return <div className={clase}>{contenido}</div>;
  return (
    <InstallmentEditor
      installment={cuota}
      trigger={
        <button
          type="button"
          aria-label={t("Installment {numero}: {cop}, {ESTATUS}, due {date}", { numero: cuota.numero, cop: formatCop(cuota.valor), ESTATUS: ESTATUS[cuota.estatus] ?? cuota.estatus, date: formatDate(cuota.vence) })}
          className={cn(clase, "transition-colors hover:bg-hover focus-visible:outline-2 focus-visible:outline-focus")}
        >
          {contenido}
        </button>
      }
    />
  );
}

/** Borrado de un abono (los pagos no se borran desde la ficha). */
export function CreditDelete({ creditId }: { creditId: string }) {
  const router = useRouter();
  const [confirmando, setConfirmando] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();

  async function eliminar() {
    setLoading(true);
    setError(undefined);
    const res = await fetch(`/api/pack/cobranza/credits/${creditId}`, { method: "DELETE" });
    setLoading(false);
    if (!res.ok) {
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      setError(json.error ?? t("Couldn't delete the partial payment."));
      return;
    }
    router.refresh();
  }

  return (
    <div className="flex items-center justify-end gap-1">
      {confirmando ? (
        <>
          <Button
            className="text-status-danger-fg"
            disabled={loading}
            onClick={eliminar}
            size="sm"
            variant="outline"
          >
            {loading ? "…" : t("Confirm")}
          </Button>
          <Button onClick={() => setConfirmando(false)} aria-label={t("Cancel")} size="icon" title={t("Cancel")} variant="outline"><X className="h-4 w-4" aria-hidden /></Button>
        </>
      ) : (
        <Button onClick={() => setConfirmando(true)} aria-label={t("Delete partial payment")} size="icon" title={t("Delete partial payment")} variant="ghost" className="pointer-coarse:h-11 pointer-coarse:w-11"><Trash2 className="h-4 w-4 text-status-danger-fg" aria-hidden /></Button>
      )}
      <FormFeedback error={error} className="text-xs" />
    </div>
  );
}
