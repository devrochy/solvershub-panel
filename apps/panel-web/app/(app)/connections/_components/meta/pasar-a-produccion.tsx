"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { ItemsChecklist } from "@/components/domain/checklist-produccion";
import { RegistroPinForm } from "@/components/domain/registro-pin-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Stepper, type StepItem } from "@/components/ui/stepper";
import { Textarea } from "@/components/ui/textarea";
import type { components } from "@/lib/api/schema";
import { bloquean, pasoActual } from "@/lib/promocion";
import { useAction } from "@/lib/use-action";
import { localized, t } from "@/lib/i18n";

type PromotionState = components["schemas"]["PromotionState"];
type PromotionCheck = components["schemas"]["ReadinessItem"];

async function promocion(connectionId: string, payload: Record<string, unknown>) {
  const res = await fetch(`/api/meta/connections/${connectionId}/promotion`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const json = (await res.json().catch(() => ({}))) as { error?: string } & Record<string, unknown>;
  return { ok: res.ok, error: json.error, data: json };
}

const ESTADOS: Record<string, string> = localized(() => ({
  connected: t("connected"),
  pending: t("pending"),
  error: t("with error"),
  disconnected: t("disconnected"),
}));

/**
 * Guía de "Pasar a producción" (HU-CONN-06, un paso a la vez en CON-25): número real, registro,
 * plantillas y verificar. Se abre el primer paso sin hacer; los demás se abren con un toque.
 */
export function PasarAProduccion({ estado }: { estado: PromotionState }) {
  const router = useRouter();
  const { run, pending } = useAction();
  const [checks, setChecks] = useState<PromotionCheck[] | null>(null);
  const id = estado.connection_id;
  // Los pasos 1 a 3 trabajan sobre la conexión de producción de la misma app (la crea el paso 1).
  const prod = estado.production_connection_id;
  const pasos = Object.fromEntries(estado.steps.map((p) => [p.key, p]));
  const actual = pasoActual(estado.steps);
  const promovida = estado.environment === "production";
  const bloqueada = Boolean(estado.blocked_reason) && !promovida;

  async function onNumero(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    await run(async () => {
      const res = await promocion(id, {
        action: "number",
        waba_id: String(data.get("waba_id") ?? ""),
        phone_number_id: String(data.get("phone_number_id") ?? ""),
        access_token: String(data.get("access_token") ?? ""),
      });
      return { ok: res.ok, error: res.error, success: t("Real number saved.") };
    });
  }

  async function sincronizarPlantillas() {
    await run(async () => {
      const res = await fetch(`/api/meta/connections/${prod}/templates`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "sync" }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      return { ok: res.ok, error: json.error, success: t("Templates synced.") };
    });
  }

  async function verificar(terminar: boolean) {
    await run(async () => {
      const res = await promocion(id, { action: terminar ? "finish" : "verify" });
      if (!res.ok) return { ok: false, error: res.error };
      const lista = (res.data.checks ?? []) as PromotionCheck[];
      setChecks(lista);
      if (terminar && res.data.promoted !== true) {
        const fallan = bloquean(lista);
        return {
          ok: false,
          error:
            fallan > 0
              ? t("Not yet: {fallan} check(s) with problems. Review them below.", { fallan })
              : t("Not yet: some required checks have no data. Verify again in a few seconds."),
        };
      }
      if (terminar && prod) {
        // La de prueba quedó dada de baja: la guía sigue en la de producción.
        router.push(`/connections/meta/${prod}/go-live`);
      }
      return {
        ok: true,
        success: terminar ? t("The connection is now in production.") : t("Checks updated."),
      };
    });
  }

  const [abierto, setAbierto] = useState<string>(actual ?? "verify");
  const estadoDe = (key: string, hecho: boolean): StepItem["state"] =>
    abierto === key ? "current" : hecho ? "complete" : "upcoming";

  const pasoNumero = (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-body">
        {t("Add your real number to a WhatsApp Business account in your Meta app (in Live mode) and paste its identifiers here. The test connection keeps working until you finish.")}
      </p>
      {pasos.real_number?.done && <p className="text-sm text-headline">{t("Current number: {detail}", { detail: pasos.real_number.detail })}</p>}
      {!promovida && (
        <form className="flex flex-col gap-3" onSubmit={(e) => void onNumero(e)}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t("WhatsApp Business account (WABA ID)")} htmlFor="promo_waba">
              <Input id="promo_waba" name="waba_id" required disabled={bloqueada} inputMode="numeric" />
            </Field>
            <Field label={t("Number identifier (Phone number ID)")} htmlFor="promo_phone">
              <Input id="promo_phone" name="phone_number_id" required disabled={bloqueada} inputMode="numeric" />
            </Field>
          </div>
          <Field
            label={t("Permanent access token")}
            htmlFor="promo_token"
            help={t("From a system user with access to that account. If you leave it empty, the saved one is used.")}
          >
            <Textarea id="promo_token" name="access_token" rows={2} autoComplete="off" disabled={bloqueada} />
          </Field>
          <div>
            <Button type="submit" loading={pending} disabled={bloqueada} variant={pasos.real_number?.done ? "outline" : "accent"}>
              {pasos.real_number?.done ? t("Change number") : t("Save and continue")}
            </Button>
          </div>
        </form>
      )}
    </div>
  );

  const pasoRegistro = !pasos.real_number?.done ? (
    <p className="text-sm text-text-soft">{t("First save the real number.")}</p>
  ) : pasos.number_registered?.done ? (
    <p className="text-sm text-body">{pasos.number_registered.detail}</p>
  ) : (
    estado.phone_number_id &&
    prod && (
      <RegistroPinForm connectionId={prod} phoneNumberId={estado.phone_number_id} requerido onRegistered={() => router.refresh()} />
    )
  );

  const pasoPlantillas = (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-body">
        {pasos.templates?.detail ? t("You need at least one Meta-approved template to write to a customer after 24 hours without a reply. Now: {detail}.", { detail: pasos.templates.detail }) : t("You need at least one Meta-approved template to write to a customer after 24 hours without a reply.")}
      </p>
      <div className="flex flex-wrap gap-2">
        {prod && (
          <Button asChild variant="outline">
            <Link href={`/connections/meta/${prod}/templates`}>{t("Go to Templates")}</Link>
          </Button>
        )}
        <Button variant="ghost" disabled={pending || !prod} onClick={() => void sincronizarPlantillas()}>
          {t("Pull from Meta")}
        </Button>
      </div>
    </div>
  );

  const pasoVerificar = (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-body">
        {t("We check the connection with your own Meta app. If nothing fails, the test connection is removed; its test conversations don't move to your real number.")}
      </p>
      {checks && checks.length > 0 && <ItemsChecklist items={checks} connectionId={prod ?? id} />}
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" disabled={pending || bloqueada || !prod} onClick={() => void verificar(false)}>
          {t("Review")}
        </Button>
        {!promovida && (
          <Button variant="accent" disabled={pending || bloqueada || !prod} onClick={() => void verificar(true)}>
            {t("Move to production")}
          </Button>
        )}
      </div>
    </div>
  );

  const pasosDeLaGuia: StepItem[] = [
    { id: "real_number", title: t("Real number"), state: estadoDe("real_number", pasos.real_number?.done ?? false), stateLabel: t("Done"), content: pasoNumero },
    {
      id: "number_registered",
      title: t("Registration with PIN"),
      state: estadoDe("number_registered", pasos.number_registered?.done ?? false),
      stateLabel: t("Done"),
      content: pasoRegistro,
    },
    { id: "templates", title: t("Approved templates"), state: estadoDe("templates", pasos.templates?.done ?? false), stateLabel: t("Done"), content: pasoPlantillas },
    { id: "verify", title: t("Check and move to production"), state: estadoDe("verify", promovida), stateLabel: t("Done"), content: pasoVerificar },
  ];

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-body">
        {promovida ? prod && prod !== id ? t("The connection is in production and {ESTADOS}. The real number's connection is {ESTADOS2}.", { ESTADOS: ESTADOS[estado.status] ?? estado.status, ESTADOS2: ESTADOS[estado.production_status ?? ""] ?? t("not created") }) : t("The connection is in production and {ESTADOS}.", { ESTADOS: ESTADOS[estado.status] ?? estado.status }) : prod && prod !== id ? t("The connection is in test and {ESTADOS}. The real number's connection is {ESTADOS2}.", { ESTADOS: ESTADOS[estado.status] ?? estado.status, ESTADOS2: ESTADOS[estado.production_status ?? ""] ?? t("not created") }) : t("The connection is in test and {ESTADOS}.", { ESTADOS: ESTADOS[estado.status] ?? estado.status })}
      </p>
      {estado.production_status_reason && prod !== id && <p className="text-sm text-body">{estado.production_status_reason}</p>}

      {promovida && (
        <div role="status" className="rounded-lg border border-status-success-border bg-status-success-bg p-4 text-sm">
          <p className="font-medium text-headline">{t("The connection is already in production.")}</p>
          <p className="text-body">{t("Your customers can now write to your real number.")}</p>
        </div>
      )}
      {bloqueada && (
        <div role="alert" className="rounded-lg border border-status-warning-border bg-status-warning-bg p-4 text-sm text-body">
          {estado.blocked_reason}
        </div>
      )}

      <Card>
        <CardContent className="pt-5">
          <Stepper label={t("Steps to move to production")} steps={pasosDeLaGuia} onSelect={setAbierto} />
        </CardContent>
      </Card>
    </div>
  );
}
