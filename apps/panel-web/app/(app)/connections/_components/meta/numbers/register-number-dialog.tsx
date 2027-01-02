"use client";

import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { InputPassword } from "@/components/ui/input-password";
import { parsePin } from "@/lib/meta-pin";
import { useAction } from "@/lib/use-action";
import { t } from "@/lib/i18n";

/** Registro de un número en la Cloud API con el PIN de verificación en dos pasos; se abre desde el menú del número. */
export function RegisterNumberDialog({
  connectionId,
  phoneNumberId,
  label,
  abierto,
  onAbiertoChange,
}: {
  connectionId: string;
  phoneNumberId: string;
  label: string;
  abierto: boolean;
  onAbiertoChange: (abierto: boolean) => void;
}) {
  const { run, pending } = useAction();
  const [pinError, setPinError] = useState<string>();

  function onOpenChange(next: boolean) {
    onAbiertoChange(next);
    if (!next) setPinError(undefined);
  }

  async function register(pin: string | null) {
    const res = await fetch(
      `/api/meta/connections/${connectionId}/numbers/${encodeURIComponent(phoneNumberId)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "register", pin }),
      },
    );
    const json = (await res.json().catch(() => ({}))) as { error?: string };
    return {
      ok: res.ok,
      error: json.error ?? t("Couldn't register the number."),
      success: t("Number registered."),
    };
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = parsePin(String(new FormData(event.currentTarget).get("pin") ?? ""));
    if ("error" in parsed) {
      setPinError(parsed.error);
      return;
    }
    setPinError(undefined);
    if (await run(() => register(parsed.pin))) onOpenChange(false);
  }

  return (
    <Dialog open={abierto} onOpenChange={onOpenChange}>
      <DialogContent title={t("Register number")} description={label} className="max-w-md">
        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <p className="text-sm text-body">
            {t("Meta requires registering the number with a 6-digit PIN before your agent can send and receive messages with it.")}
          </p>
          <Field
            label={t("Two-step verification PIN")}
            htmlFor={`pin-${phoneNumberId}`}
            help={t("If the number already has two-step verification, type that PIN. If you leave it empty, the saved PIN is used or a new one is created.")}
            error={pinError}
          >
            <InputPassword
              etiqueta="PIN"
              id={`pin-${phoneNumberId}`}
              name="pin"
              inputMode="numeric"
              autoComplete="off"
              maxLength={6}
              aria-invalid={pinError ? true : undefined}
            />
          </Field>

          <div className="mt-2 flex justify-end gap-2">
            <DialogClose asChild>
              <Button type="button" variant="ghost">
                {t("Cancel")}
              </Button>
            </DialogClose>
            <Button type="submit" variant="accent" loading={pending}>
              {t("Register number")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
