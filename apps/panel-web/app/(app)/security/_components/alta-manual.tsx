"use client";

import { useState, type FormEvent } from "react";
import { Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { useAction } from "@/lib/use-action";
import { t } from "@/lib/i18n";

export type CuentaOpcion = { id: string; email: string; nombre?: string | null };

/** Alta manual de un equipo ya aprobado (caso: ya tienes el identificador del teléfono). */
export function AltaManual({ cuentas }: { cuentas: CuentaOpcion[] }) {
  const { run, pending } = useAction();
  const [abierto, setAbierto] = useState(false);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    void run(async () => {
      const res = await fetch("/api/access/devices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          admin_id: String(data.get("cuenta") ?? ""),
          device_id: String(data.get("device") ?? "").trim(),
          label: String(data.get("label") ?? ""),
          plataforma: String(data.get("plataforma") ?? "android"),
        }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (res.ok) setAbierto(false);
      return { ok: res.ok, status: res.status, error: json.error, success: t("Device registered and approved.") };
    });
  }

  return (
    <Dialog open={abierto} onOpenChange={setAbierto}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline">
          <Plus className="h-4 w-4" aria-hidden /> {t("Register a device")}
        </Button>
      </DialogTrigger>
      <DialogContent
        title={t("Register a device")}
        description={t("It's approved right away for that account: useful when you already have the phone's identifier.")}
        className="max-w-md"
      >
        <form onSubmit={onSubmit} className="flex flex-col gap-3">
          <Field label={t("Account")} htmlFor="alta-cuenta" required>
            <Select id="alta-cuenta" name="cuenta" required defaultValue="">
              <option value="" disabled>
                {t("Choose an account")}
              </option>
              {cuentas.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre ? `${c.nombre} · ${c.email}` : c.email}
                </option>
              ))}
            </Select>
          </Field>
          <Field
            label={t("Device identifier")}
            htmlFor="alta-device"
            help={t("It appears in the app on that phone, under Security.")}
            required
          >
            <Input id="alta-device" name="device" required minLength={4} maxLength={128} autoComplete="off" />
          </Field>
          <Field label={t("Device name (optional)")} htmlFor="alta-label">
            <Input id="alta-label" name="label" maxLength={80} placeholder={t("Ana's phone")} />
          </Field>
          <Field label={t("System")} htmlFor="alta-plataforma">
            <Select id="alta-plataforma" name="plataforma" defaultValue="android">
              <option value="android">Android</option>
              <option value="ios">iPhone</option>
            </Select>
          </Field>
          <div className="flex justify-end gap-2">
            <DialogClose asChild>
              <Button type="button" variant="outline">
                {t("Cancel")}
              </Button>
            </DialogClose>
            <Button type="submit" variant="accent" disabled={pending}>
              {t("Register device")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
