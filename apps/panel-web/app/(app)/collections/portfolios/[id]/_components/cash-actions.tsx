"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { FormFeedback } from "@/components/ui/form-feedback";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { t } from "@/lib/i18n";

/** Ajuste manual de la caja de la cartera (deja el saldo en el valor indicado). */
export function CashAdjustDialog({
  portfolioId,
  saldoActual,
  trigger,
}: {
  portfolioId: string;
  saldoActual: number;
  trigger: ReactNode;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<{ loading?: boolean; error?: string }>({});

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setStatus({ loading: true });
    const res = await fetch(`/api/pack/cobranza/portfolios/${portfolioId}/cash/adjustment`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        valor_nuevo: Number(data.get("valor_nuevo") ?? 0),
        motivo: String(data.get("motivo") ?? ""),
      }),
    });
    setStatus({ loading: false });
    if (!res.ok) {
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      setStatus({ error: json.error ?? t("Couldn't adjust the cash register.") });
      return;
    }
    setOpen(false);
    router.refresh();
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent
        title={t("Adjust cash")}
        description={t("Sets the cash balance to the real amount. It's recorded with the reason.")}
      >
        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <Field label={t("Current balance")} htmlFor="saldo_actual">
            <Input id="saldo_actual" value={saldoActual} readOnly disabled />
          </Field>
          <Field label={t("New balance")} htmlFor="valor_nuevo">
            <Input id="valor_nuevo" name="valor_nuevo" type="number" step="0.01" required />
          </Field>
          <Field label={t("Reason")} htmlFor="motivo">
            <Textarea id="motivo" name="motivo" rows={3} required placeholder={t("E.g., physical cash count")} />
          </Field>
          <div className="flex items-center gap-3">
            <Button type="submit" disabled={status.loading}>
              {status.loading ? t("Adjusting…") : t("Adjust cash")}
            </Button>
            <FormFeedback error={status.error} />
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Acciones de jornada: cierre del día (snapshot) y apertura. */
export function CashDayActions({ portfolioId }: { portfolioId: string }) {
  const router = useRouter();
  const [status, setStatus] = useState<{ loading?: string; error?: string; success?: string }>({});

  async function run(action: "closing" | "opening") {
    setStatus({ loading: action });
    const res = await fetch(`/api/pack/cobranza/portfolios/${portfolioId}/cash/${action}`, {
      method: "POST",
    });
    if (!res.ok) {
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      setStatus({ error: json.error ?? t("Couldn't complete the action.") });
      return;
    }
    setStatus({
      success: action === "closing" ? t("Day closing generated.") : t("Opening recorded."),
    });
    router.refresh();
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        disabled={Boolean(status.loading)}
        onClick={() => void run("closing")}
        variant="outline"
      >
        {status.loading === "closing" ? t("Closing…") : t("Close the day")}
      </Button>
      <Button
        disabled={Boolean(status.loading)}
        onClick={() => void run("opening")}
        variant="outline"
      >
        {status.loading === "opening" ? t("Recording…") : t("Record opening")}
      </Button>
      <FormFeedback error={status.error} success={status.success} />
    </div>
  );
}

/** Aporte de capital a la cartera (suma a la caja). */
export function InjectionDialog({ portfolioId }: { portfolioId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<{ loading?: boolean; error?: string }>({});

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setStatus({ loading: true });
    const res = await fetch(`/api/pack/cobranza/portfolios/${portfolioId}/injections`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        valor: Number(data.get("valor") ?? 0),
        comentario: String(data.get("comentario") ?? ""),
      }),
    });
    setStatus({ loading: false });
    if (!res.ok) {
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      setStatus({ error: json.error ?? t("Couldn't record the cash injection.") });
      return;
    }
    setOpen(false);
    router.refresh();
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">
          {t("Record cash injection")}
        </Button>
      </DialogTrigger>
      <DialogContent
        title={t("Record capital injection")}
        description={t("The contribution adds to the portfolio's cash balance and is logged in the audit log.")}
      >
        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <Field label={t("Value")} htmlFor="valor">
            <Input id="valor" name="valor" type="number" min={1} step="0.01" required />
          </Field>
          <Field label={t("Comment")} htmlFor="comentario">
            <Textarea id="comentario" name="comentario" rows={3} placeholder={t("E.g., owner's contribution")} />
          </Field>
          <div className="flex items-center gap-3">
            <Button type="submit" disabled={status.loading}>
              {status.loading ? t("Recording…") : t("Record cash injection")}
            </Button>
            <FormFeedback error={status.error} />
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Genera la liquidación del período (diario, semanal, quincenal o mensual). */
export function LiquidationDialog({ portfolioId }: { portfolioId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<{ loading?: boolean; error?: string }>({});

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setStatus({ loading: true });
    const res = await fetch(`/api/pack/cobranza/portfolios/${portfolioId}/liquidations`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ periodo: String(data.get("periodo") ?? "diario") }),
    });
    setStatus({ loading: false });
    if (!res.ok) {
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      setStatus({ error: json.error ?? t("Couldn't generate the settlement.") });
      return;
    }
    setOpen(false);
    router.refresh();
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">
          {t("Generate settlement")}
        </Button>
      </DialogTrigger>
      <DialogContent
        title={t("Generate settlement")}
        description={t("Calculates collected, lent, expenses, cash injections, commission and the day's summary.")}
      >
        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <Field label={t("Period")} htmlFor="periodo">
            <Select id="periodo" name="periodo" defaultValue="diario">
              <option value="diario">{t("Daily (today)")}</option>
              <option value="semanal">{t("Weekly (7 days)")}</option>
              <option value="quincenal">{t("Biweekly (15 days)")}</option>
              <option value="mensual">{t("Monthly (30 days)")}</option>
            </Select>
          </Field>
          <div className="flex items-center gap-3">
            <Button type="submit" disabled={status.loading}>
              {status.loading ? t("Generating…") : t("Generate settlement")}
            </Button>
            <FormFeedback error={status.error} />
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
