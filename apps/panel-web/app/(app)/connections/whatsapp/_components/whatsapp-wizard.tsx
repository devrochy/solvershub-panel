"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

import type { components } from "@/lib/api/schema";
import { ChevronDown } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { InputPassword } from "@/components/ui/input-password";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { ResultadoConPlan } from "@/components/domain/aviso-limite-de-plan";
import { RegistroPinForm } from "@/components/domain/registro-pin-form";

import { EmbeddedSignup } from "./embedded-signup";
import { t } from "@/lib/i18n";

type Estado = components["schemas"]["WizardState"];
type Sesion = components["schemas"]["WizardSessionOut"];

type AltaByok = components["schemas"]["WizardByokOut"];

async function enviar(action: string, payload: Record<string, unknown>) {
  const res = await fetch("/api/meta/wizard", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, ...payload }),
  });
  const json = (await res.json().catch(() => ({}))) as { error?: string; code?: string };
  return res.ok
    ? { ok: true as const, data: json as unknown }
    : { ok: false as const, error: json.error ?? t("Couldn't complete it."), code: json.code };
}

/** Alta de WhatsApp (CON-16): con Facebook primero; con tu app de Meta y a mano, plegados debajo. */
export function WhatsappWizard({ estado, sesion }: { estado: Estado; sesion: Sesion | null }) {
  const router = useRouter();
  const [status, setStatus] = useState<{ loading?: string; error?: string; code?: string; success?: string }>({});
  const [entorno, setEntorno] = useState<"sandbox" | "production">("sandbox");
  // Alta BYOK que quedó esperando el registro del número con su PIN (HU-CONN-06).
  const [porRegistrar, setPorRegistrar] = useState<AltaByok | null>(null);

  async function correr(action: string, payload: Record<string, unknown>, ok: string) {
    setStatus({ loading: action });
    const res = await enviar(action, payload);
    if (!res.ok) {
      setStatus({ error: res.error, code: res.code });
      return;
    }
    setStatus({ success: ok });
    router.refresh();
  }

  async function onByok(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setStatus({ loading: "byok" });
    setPorRegistrar(null);
    const res = await enviar("byok", {
      app_id: String(data.get("app_id") ?? ""),
      app_secret: String(data.get("app_secret") ?? ""),
      phone_number_id: String(data.get("phone_number_id") ?? ""),
      access_token: String(data.get("access_token") ?? ""),
      waba_id: String(data.get("waba_id") ?? ""),
      verify_token: String(data.get("verify_token") ?? ""),
      environment: entorno,
    });
    if (!res.ok) {
      setStatus({ error: res.error, code: res.code });
      return;
    }
    const alta = res.data as AltaByok;
    const destino = alta.environment === "production" ? t("production") : t("test");
    if (alta.needsRegistration) {
      setPorRegistrar(alta);
      setStatus({
        success: t("Connection {destino} created. The number still needs to be registered with its PIN.", { destino }),
      });
    } else {
      setStatus({ success: t("Connection {destino} created and connected.", { destino }) });
    }
    router.refresh();
  }

  function onManual(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    void correr(
      "manual",
      {
        waba_id: String(data.get("waba_id") ?? ""),
        phone_number_id: String(data.get("phone_number_id") ?? ""),
        token: String(data.get("token") ?? ""),
        business_id: String(data.get("business_id") ?? ""),
      },
      t("Connection created."),
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle as="h2">{t("Connect with Facebook")}</CardTitle>
            {estado.meta_configured ? <Badge variant="accent">{t("Recommended")}</Badge> : <Badge variant="warning">{t("Not set up")}</Badge>}
          </div>
          <p className="text-sm text-body">{t("You sign in with Facebook, choose your number and you're done. It's the fastest way.")}</p>
        </CardHeader>
        <CardContent>
          <EmbeddedSignup estado={estado} inicial={sesion} />
        </CardContent>
      </Card>

      <ResultadoConPlan error={status.error} code={status.code} success={status.success} />

      <details className="group rounded-lg border border-border-soft bg-surface">
        <summary className="flex min-h-14 cursor-pointer items-center justify-between gap-3 px-5 py-3">
          <span className="flex flex-col">
            <span className="text-sm font-medium text-headline">{t("With your own Meta app")}</span>
            <span className="text-xs text-text-soft">{t("If you already have an app in Meta for Developers and prefer to use it.")}</span>
          </span>
          <ChevronDown aria-hidden className="h-4 w-4 shrink-0 text-text-soft transition-transform group-open:rotate-180" />
        </summary>
        <div className="border-t border-border-soft px-5 py-5">
          <form className="flex flex-col gap-4" onSubmit={(e) => void onByok(e)}>
            <Field
              label={t("Number")}
              htmlFor="byok_environment"
              help={
                entorno === "production"
                  ? t("Your real number. The app has to be in Live mode and the token must be permanent. If the number isn't registered, we'll ask you for its PIN later.")
                  : t("The test number Meta creates in your app (under “API Setup”). You can move it to production later.")
              }
            >
              <Select
                id="byok_environment"
                name="environment"
                value={entorno}
                onChange={(e) => setEntorno(e.target.value === "production" ? "production" : "sandbox")}
              >
                <option value="sandbox">{t("Meta's test number")}</option>
                <option value="production">{t("My real number")}</option>
              </Select>
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t("App identifier (App ID)")} htmlFor="byok_app_id">
                <Input id="byok_app_id" name="app_id" required inputMode="numeric" />
              </Field>
              <Field label={t("App secret key (App Secret)")} htmlFor="byok_app_secret">
                <InputPassword etiqueta={t("secret key")} id="byok_app_secret" name="app_secret" required />
              </Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t("WhatsApp Business account (WABA ID)")} htmlFor="byok_waba_id">
                <Input id="byok_waba_id" name="waba_id" required inputMode="numeric" />
              </Field>
              <Field label={t("Number identifier (Phone number ID)")} htmlFor="byok_phone">
                <Input id="byok_phone" name="phone_number_id" required inputMode="numeric" />
              </Field>
            </div>
            <Field label={t("Access token")} htmlFor="byok_token">
              <Textarea id="byok_token" name="access_token" required rows={2} />
            </Field>
            <Field
              label={t("Webhook verify token")}
              htmlFor="byok_verify"
              help={t("Optional: if you leave it empty, we'll create one for this connection.")}
            >
              <Input id="byok_verify" name="verify_token" />
            </Field>
            <div>
              <Button loading={status.loading === "byok"} type="submit" variant="outline">
                {t("Connect with my app")}
              </Button>
            </div>
          </form>

          {porRegistrar && (
            <div className="mt-6 rounded-lg border border-status-warning-border bg-status-warning-bg p-4">
              <p className="font-medium text-headline">{t("Register the number with its PIN")}</p>
              <p className="mb-4 text-sm text-body">
                {t("Meta doesn't have the number registered yet: until you register it, it won't send or receive messages.{value}", { value: porRegistrar.registrationError ? ` ${porRegistrar.registrationError}` : "" })}
              </p>
              <RegistroPinForm
                connectionId={porRegistrar.connectionId}
                phoneNumberId={porRegistrar.phoneNumberId}
                requerido={porRegistrar.environment === "production"}
                onRegistered={() => {
                  setPorRegistrar(null);
                  setStatus({ success: t("Number registered: the connection is now connected.") });
                }}
              />
            </div>
          )}
        </div>
      </details>

      <details className="group rounded-lg border border-border-soft bg-surface">
        <summary className="flex min-h-14 cursor-pointer items-center justify-between gap-3 px-5 py-3">
          <span className="flex flex-col">
            <span className="text-sm font-medium text-headline">{t("With the details at hand")}</span>
            <span className="text-xs text-text-soft">{t("In case the above fails: you paste the IDs and the token.")}</span>
          </span>
          <ChevronDown aria-hidden className="h-4 w-4 shrink-0 text-text-soft transition-transform group-open:rotate-180" />
        </summary>
        <div className="border-t border-border-soft px-5 py-5">
          <form className="flex flex-col gap-4" onSubmit={onManual}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t("WhatsApp Business account (WABA ID)")} htmlFor="manual_waba">
                <Input id="manual_waba" name="waba_id" required inputMode="numeric" />
              </Field>
              <Field label={t("Number identifier (Phone number ID)")} htmlFor="manual_phone">
                <Input id="manual_phone" name="phone_number_id" required inputMode="numeric" />
              </Field>
            </div>
            <Field label={t("Access token")} htmlFor="manual_token">
              <Textarea id="manual_token" name="token" required rows={2} />
            </Field>
            <Field label={t("Meta portfolio (Business ID)")} htmlFor="manual_business" help={t("Optional.")}>
              <Input id="manual_business" name="business_id" inputMode="numeric" />
            </Field>
            <div>
              <Button loading={status.loading === "manual"} type="submit" variant="outline">
                {t("Create the connection")}
              </Button>
            </div>
          </form>
        </div>
      </details>
    </div>
  );
}
