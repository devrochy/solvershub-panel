"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

import { ResultadoConPlan } from "@/components/domain/aviso-limite-de-plan";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { t } from "@/lib/i18n";

/** Alta de un número telefónico en una conexión Meta. */
export function AddNumberDialog({ connectionId }: { connectionId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<{ loading?: boolean; error?: string; code?: string }>({});

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setStatus({ loading: true });
    const res = await fetch(`/api/meta/connections/${connectionId}/numbers`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        cc: String(data.get("cc") ?? ""),
        phone_number: String(data.get("phone_number") ?? ""),
        verified_name: String(data.get("verified_name") ?? ""),
      }),
    });
    const json = (await res.json().catch(() => ({}))) as { error?: string; code?: string };
    if (!res.ok) {
      setStatus({ error: json.error ?? t("Couldn't add the number."), code: json.code });
      return;
    }
    setStatus({});
    setOpen(false);
    router.refresh();
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="accent">{t("Add number")}</Button>
      </DialogTrigger>
      <DialogContent
        title={t("Add number")}
        description={t("Meta adds it to your WhatsApp Business account; then you verify it with a code.")}
      >
        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <div className="grid gap-4 sm:grid-cols-[6rem_1fr]">
            <Field label={t("Country")} htmlFor="cc" required help={t("Only the code: 57")}>
              <Input id="cc" name="cc" placeholder="57" required />
            </Field>
            <Field label={t("Number")} htmlFor="phone" required>
              <Input id="phone" name="phone_number" placeholder="3001234567" required />
            </Field>
          </div>
          <Field label={t("Name your customers will see")} htmlFor="vname" required help={t("Meta reviews it: use your business name")}>
            <Input id="vname" name="verified_name" required />
          </Field>

          <ResultadoConPlan error={status.error} code={status.code} />

          <div className="mt-2 flex justify-end gap-2">
            <DialogClose asChild>
              <Button type="button" variant="ghost">{t("Cancel")}</Button>
            </DialogClose>
            <Button type="submit" variant="accent" loading={status.loading}>
              {t("Add number")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
