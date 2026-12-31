"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { Pencil } from "lucide-react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { FormFeedback } from "@/components/ui/form-feedback";
import { Input } from "@/components/ui/input";
import { t } from "@/lib/i18n";

type Gasto = { id: string; descripcion: string; valor: number; aprobado: boolean };

/** Alta y edición de gastos de la cartera (el aprobado no se edita: descuadraría la caja). */
export function ExpenseFormDialog({
  portfolioId,
  expense,
  trigger,
}: {
  portfolioId: string;
  expense?: Gasto;
  trigger: ReactNode;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<{ loading?: boolean; error?: string }>({});
  const editando = Boolean(expense);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setStatus({ loading: true });
    const res = await fetch(
      editando ? `/api/pack/cobranza/expenses/${expense?.id}` : "/api/pack/cobranza/expenses",
      {
        method: editando ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(editando ? {} : { cartera_id: portfolioId }),
          descripcion: String(data.get("descripcion") ?? ""),
          valor: Number(data.get("valor") ?? 0),
        }),
      },
    );
    setStatus({ loading: false });
    if (!res.ok) {
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      setStatus({ error: json.error ?? t("Couldn't save the expense.") });
      return;
    }
    setOpen(false);
    router.refresh();
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent
        title={editando ? t("Edit expense") : t("Record expense")}
        description={t("The expense starts unapproved; approving it deducts it from cash.")}
      >
        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <Field label={t("Description")} htmlFor="descripcion">
            <Input id="descripcion" name="descripcion" defaultValue={expense?.descripcion} required />
          </Field>
          <Field label={t("Value")} htmlFor="valor">
            <Input
              id="valor"
              name="valor"
              type="number"
              min={1}
              step="0.01"
              defaultValue={expense?.valor}
              required
            />
          </Field>
          <div className="flex items-center gap-3">
            <Button type="submit" disabled={status.loading}>
              {status.loading ? t("Saving…") : editando ? t("Save changes") : t("Record expense")}
            </Button>
            <FormFeedback error={status.error} />
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Acciones de un gasto sin aprobar: aprobarlo, con confirmación, y corregirlo. */
export function ExpenseRowActions({
  portfolioId,
  expense,
}: {
  portfolioId: string;
  expense: Gasto;
}) {
  const router = useRouter();
  const confirmar = useConfirm();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();

  if (expense.aprobado) return null;

  async function aprobar() {
    const ok = await confirmar({
      title: t("Approve this expense?"),
      description: t("{descripcion} is deducted from the portfolio's cash.", { descripcion: expense.descripcion }),
      confirmLabel: t("Approve expense"),
      destructive: false,
    });
    if (!ok) return;
    setLoading(true);
    setError(undefined);
    const res = await fetch(`/api/pack/cobranza/expenses/${expense.id}/approve`, { method: "POST" });
    setLoading(false);
    if (!res.ok) {
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      setError(json.error ?? t("Couldn't approve the expense."));
      return;
    }
    router.refresh();
  }

  return (
    <div className="flex items-center justify-end gap-1">
      <FormFeedback error={error} className="text-xs" />
      <ExpenseFormDialog
        expense={expense}
        portfolioId={portfolioId}
        trigger={
          <Button aria-label={t("Edit the expense {descripcion}", { descripcion: expense.descripcion })} size="icon" title={t("Edit")} variant="ghost" className="pointer-coarse:h-11 pointer-coarse:w-11">
            <Pencil className="h-4 w-4" aria-hidden />
          </Button>
        }
      />
      <Button size="sm" variant="outline" disabled={loading} onClick={() => void aprobar()} className="pointer-coarse:h-11">
        {loading ? t("Approving…") : t("Approve")}
      </Button>
    </div>
  );
}
