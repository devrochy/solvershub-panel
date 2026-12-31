"use client";

import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import type { components } from "@/lib/api/schema";
import { useAction } from "@/lib/use-action";
import { t as texto } from "@/lib/i18n";

type Opciones = components["schemas"]["TestMessageOptions"];

/**
 * "Enviar mensaje de prueba" (HU-SH-05): manda una plantilla aprobada sin variables al número
 * que escribas. Fuera de la ventana de 24 h Meta solo deja escribir con plantilla; el envío lo
 * cobra Meta al negocio como cualquier plantilla.
 */
export function MensajePrueba({ connectionId, opciones }: { connectionId: string; opciones: Opciones }) {
  const { run, pending } = useAction({ refresh: false });
  const [toError, setToError] = useState<string>();

  if (!opciones.can_send) {
    return <p className="text-sm text-body">{opciones.blocked_reason ?? texto("This connection can't send yet.")}</p>;
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const to = String(data.get("to") ?? "").trim();
    const digitos = to.replace(/[\s+\-().]/g, "");
    if (!/^[0-9]{8,15}$/.test(digitos)) {
      setToError(texto("Type the number with the country code, for example +57 300 123 4567."));
      return;
    }
    setToError(undefined);
    const [templateName, language] = String(data.get("template") ?? "").split("|");
    await run(async () => {
      const res = await fetch(`/api/meta/connections/${connectionId}/test-message`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ to, template_name: templateName, language }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string; template?: { name: string } };
      return {
        ok: res.ok,
        error: json.error ?? texto("Couldn't send the test."),
        success: texto("We sent “{name}”. Check that number's WhatsApp.", { name: json.template?.name ?? templateName }),
      };
    });
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={(e) => void onSubmit(e)}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={texto("Send to")} htmlFor="prueba_to" error={toError} help={texto("A WhatsApp number of yours, with country code.")}>
          <Input
            id="prueba_to"
            name="to"
            type="tel"
            inputMode="tel"
            autoComplete="off"
            placeholder="+57 300 123 4567"
            aria-invalid={toError ? true : undefined}
          />
        </Field>
        <Field label={texto("Template")} htmlFor="prueba_template" help={texto("Approved and without variables.")}>
          <Select id="prueba_template" name="template" defaultValue={`${opciones.templates[0]?.name}|${opciones.templates[0]?.language}`}>
            {opciones.templates.map((t) => (
              <option key={`${t.name}|${t.language}`} value={`${t.name}|${t.language}`}>
                {t.name} ({t.language})
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <div>
        <Button type="submit" variant="accent" disabled={pending}>
          {pending ? texto("Sending…") : texto("Send test message")}
        </Button>
      </div>
    </form>
  );
}
