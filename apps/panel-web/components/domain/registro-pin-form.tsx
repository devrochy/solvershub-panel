"use client";

import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { InputPassword } from "@/components/ui/input-password";
import { parsePin } from "@/lib/meta-pin";
import { useAction } from "@/lib/use-action";
import { t } from "@/lib/i18n";

/**
 * Registro de un número en la Cloud API con su PIN de verificación en dos pasos, en línea
 * (wizard BYOK y "Pasar a producción", HU-CONN-06). Usa la misma ruta que "Números"; si la
 * conexión solo esperaba este registro, el backend la deja conectada.
 */
export function RegistroPinForm({
  connectionId,
  phoneNumberId,
  requerido = false,
  onRegistered,
}: {
  connectionId: string;
  phoneNumberId: string;
  /** Número real de producción: el PIN es obligatorio (no se genera uno que nadie ve). */
  requerido?: boolean;
  onRegistered?: () => void;
}) {
  const { run, pending } = useAction();
  const [pinError, setPinError] = useState<string>();
  const id = `pin-${phoneNumberId}`;

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = parsePin(String(new FormData(event.currentTarget).get("pin") ?? ""));
    if ("error" in parsed) {
      setPinError(parsed.error);
      return;
    }
    if (requerido && parsed.pin === null) {
      setPinError(t("Enter the number's 6-digit PIN."));
      return;
    }
    setPinError(undefined);
    const ok = await run(async () => {
      const res = await fetch(
        `/api/meta/connections/${connectionId}/numbers/${encodeURIComponent(phoneNumberId)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "register", pin: parsed.pin }),
        },
      );
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      return {
        ok: res.ok,
        error: json.error ?? t("Couldn't register the number."),
        success: t("Number registered."),
      };
    });
    if (ok) onRegistered?.();
  }

  return (
    <form onSubmit={(e) => void onSubmit(e)} className="flex flex-col gap-3">
      <Field
        label={t("Two-step verification PIN")}
        htmlFor={id}
        help={
          requerido
            ? t("If the number already has two-step verification, enter that PIN. If not, the one you enter becomes its PIN: save it.")
            : t("If the number already has two-step verification, enter that PIN. If not, the one you enter becomes its PIN; if empty, one is generated and stored encrypted.")
        }
        error={pinError}
        className="sm:max-w-xs"
      >
        <InputPassword
          etiqueta="PIN"
          id={id}
          name="pin"
          inputMode="numeric"
          autoComplete="off"
          maxLength={6}
          aria-invalid={pinError ? true : undefined}
        />
      </Field>
      <div>
        <Button type="submit" variant="accent" disabled={pending}>
          {pending ? t("Recording…") : t("Register number")}
        </Button>
      </div>
    </form>
  );
}
