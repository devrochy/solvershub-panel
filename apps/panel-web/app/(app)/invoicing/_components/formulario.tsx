"use client";

import { useState, type FormEvent } from "react";
import { PlugZap } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { InputPassword } from "@/components/ui/input-password";
import { Select } from "@/components/ui/select";
import { type AjustesDeFacturacion } from "@/lib/facturacion";
import { toast } from "@/lib/toast-store";
import { useAction, type ActionResult } from "@/lib/use-action";
import { localized, localizedList, t } from "@/lib/i18n";

const URL_AJUSTES = "/api/pack/invoicing/settings";

const PROVEEDORES = localizedList(() => [
  { value: "", label: t("No provider: internal receipt") },
  { value: "simulado", label: t("Test provider (simulated)") },
]);

const FALTANTES: Record<string, string> = localized(() => ({
  tax_id: t("the NIT or ID document"),
  legal_name: t("the legal name"),
  tax_regime: t("the tax regime"),
  address: t("the address"),
  billing_email: t("the billing email"),
  provider: t("the provider"),
  credentials: "las credenciales del proveedor",
}));

const PRUEBA: Record<string, string> = localized(() => ({
  sin_credenciales: t("Enter the credentials to test them."),
  credenciales_invalidas: t("The provider didn't accept the credentials."),
}));

async function guardar(cuerpo: Record<string, unknown>): Promise<ActionResult> {
  const res = await fetch(URL_AJUSTES, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo) });
  if (res.ok) return { ok: true, success: t("Settings saved.") };
  const json = (await res.json().catch(() => ({}))) as { error?: string };
  return { ok: false, status: res.status, error: json.error ?? t("Couldn't save.") };
}

/**
 * Configuración de facturación del negocio (HU-FAC-05). Las credenciales nunca vuelven completas: se muestran
 * sus últimos caracteres y, si se deja el campo vacío, se conservan las guardadas.
 */
export function FormularioDeFacturacion({ ajustes, puedeEncender }: { ajustes: AjustesDeFacturacion; puedeEncender: boolean }) {
  const { run, pending } = useAction();
  const [v, setV] = useState({
    tax_id_type: ajustes.tax_id_type ?? "nit",
    tax_id: ajustes.tax_id ?? "",
    legal_name: ajustes.legal_name ?? "",
    tax_regime: ajustes.tax_regime ?? "",
    address: ajustes.address ?? "",
    billing_email: ajustes.billing_email ?? "",
    prefix: ajustes.prefix,
    mode: ajustes.mode,
    provider: ajustes.provider ?? "",
    data_deadline_hours: String(ajustes.data_deadline_hours),
    delivery_message: ajustes.delivery_message ?? "",
    allow_final_consumer: ajustes.allow_final_consumer,
    vat_responsible: ajustes.vat_responsible,
  });
  const [clave, setClave] = useState("");
  const [probando, setProbando] = useState(false);
  const pista = Object.values(ajustes.credential_hints)[0];
  const cambiar = (campo: keyof typeof v, valor: string | boolean) => setV({ ...v, [campo]: valor });

  function cuerpo(): Record<string, unknown> {
    const base: Record<string, unknown> = {
      ...v,
      data_deadline_hours: Number(v.data_deadline_hours) || ajustes.data_deadline_hours,
      provider: v.provider || null,
    };
    if (!v.provider && ajustes.provider) base.remove_provider = true;
    if (clave.trim() && v.provider) base.credentials = { api_key: clave.trim() };
    return base;
  }

  async function enviar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const ok = await run(() => guardar(cuerpo()));
    if (ok) setClave("");
  }

  async function encender(valor: boolean) {
    await run(() => guardar({ enabled: valor }));
  }

  async function probar() {
    if (!v.provider) return;
    setProbando(true);
    try {
      const res = await fetch(`${URL_AJUSTES}/test-connection`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider: v.provider, ...(clave.trim() ? { credentials: { api_key: clave.trim() } } : {}) }),
      });
      const json = (await res.json().catch(() => ({}))) as { ok?: boolean; code?: string | null; error?: string };
      if (res.ok && json.ok) toast.success(t("The connection works."));
      else toast.error(res.ok ? (PRUEBA[json.code ?? ""] ?? t("Couldn't connect to the provider.")) : (json.error ?? t("Couldn't test the connection.")));
    } finally {
      setProbando(false);
    }
  }

  const falta = ajustes.missing.map((m) => FALTANTES[m] ?? m);

  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby="estado-fact" className="flex flex-col gap-2 rounded-lg border border-border-soft bg-surface px-5 py-4">
        <h2 id="estado-fact" className="font-display text-sh-block text-headline">
          {ajustes.enabled ? t("Invoicing is on") : t("Invoicing is off")}
        </h2>
        <p className="text-sm text-body">
          {ajustes.document_kind === "factura_electronica"
            ? t("Electronic invoices will be issued with your provider.")
            : t("Without a provider, an internal receipt is issued, which isn't an electronic invoice to the DIAN.")}
        </p>
        {falta.length > 0 && <p className="text-sm text-body">{t("To turn it on, this is missing: {falta}.", { falta: falta.join(", ") })}</p>}
        {puedeEncender ? (
          <div>
            <Button type="button" variant={ajustes.enabled ? "outline" : "default"} disabled={pending || (!ajustes.enabled && falta.length > 0)} onClick={() => encender(!ajustes.enabled)}>
              {ajustes.enabled ? t("Turn off invoicing") : t("Turn on invoicing")}
            </Button>
          </div>
        ) : (
          <p className="text-sm text-text-soft">{t("For now, a platform admin turns invoicing on and off.")}</p>
        )}
      </section>

      <form onSubmit={enviar} className="flex flex-col gap-6">
        <fieldset className="flex flex-col gap-4 rounded-lg border border-border-soft bg-surface px-5 py-4">
          <legend className="px-1 font-display text-sh-block text-headline">{t("Business tax details")}</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t("ID type")} htmlFor="f-tipo">
              <Select id="f-tipo" value={v.tax_id_type} onChange={(e) => cambiar("tax_id_type", e.target.value)}>
                <option value="nit">NIT</option>
                <option value="cc">{t("Citizenship ID")}</option>
                <option value="ce">{t("Foreigner ID")}</option>
              </Select>
            </Field>
            <Field label={t("Number")} htmlFor="f-nit">
              <Input id="f-nit" value={v.tax_id} onChange={(e) => cambiar("tax_id", e.target.value)} maxLength={20} autoComplete="off" />
            </Field>
            <Field label={t("Legal name")} htmlFor="f-razon">
              <Input id="f-razon" value={v.legal_name} onChange={(e) => cambiar("legal_name", e.target.value)} maxLength={160} />
            </Field>
            <Field label={t("Tax regime")} htmlFor="f-regimen">
              <Input id="f-regimen" value={v.tax_regime} onChange={(e) => cambiar("tax_regime", e.target.value)} maxLength={80} />
            </Field>
            <Field label={t("Address")} htmlFor="f-dir">
              <Input id="f-dir" value={v.address} onChange={(e) => cambiar("address", e.target.value)} maxLength={240} />
            </Field>
            <Field label={t("Billing email")} htmlFor="f-correo">
              <Input id="f-correo" type="email" value={v.billing_email} onChange={(e) => cambiar("billing_email", e.target.value)} maxLength={320} />
            </Field>
          </div>
          <Checkbox id="f-iva" label={t("I'm VAT registered")} checked={v.vat_responsible} onCheckedChange={(c) => cambiar("vat_responsible", c)} />
        </fieldset>

        <fieldset className="flex flex-col gap-4 rounded-lg border border-border-soft bg-surface px-5 py-4">
          <legend className="px-1 font-display text-sh-block text-headline">{t("How it's issued")}</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t("Mode")} htmlFor="f-modo" help={t("With “Approve”, nothing is issued until you approve it in the inbox.")}>
              <Select id="f-modo" value={v.mode} onChange={(e) => cambiar("mode", e.target.value)}>
                <option value="aprobar">{t("Approve each document")}</option>
                <option value="automatico">{t("Automatic")}</option>
              </Select>
            </Field>
            <Field label={t("Prefix")} htmlFor="f-prefijo" help={t("Letters or numbers that start each number (max. 12).")}>
              <Input id="f-prefijo" value={v.prefix} onChange={(e) => cambiar("prefix", e.target.value)} maxLength={12} />
            </Field>
            <Field label={t("Time limit to complete details (hours)")} htmlFor="f-plazo">
              <Input id="f-plazo" type="number" min={1} max={720} value={v.data_deadline_hours} onChange={(e) => cambiar("data_deadline_hours", e.target.value)} />
            </Field>
          </div>
          <Checkbox
            id="f-final"
            label={t("Allow issuing to “final consumer” if the customer doesn't give their details")}
            checked={v.allow_final_consumer}
            onCheckedChange={(c) => cambiar("allow_final_consumer", c)}
          />
          <Field label={t("Message when sending the document (optional)")} htmlFor="f-mensaje">
            <Input id="f-mensaje" value={v.delivery_message} onChange={(e) => cambiar("delivery_message", e.target.value)} maxLength={500} />
          </Field>
        </fieldset>

        <fieldset className="flex flex-col gap-4 rounded-lg border border-border-soft bg-surface px-5 py-4">
          <legend className="px-1 font-display text-sh-block text-headline">{t("E-invoicing provider")}</legend>
          <p className="text-sm text-body">
            {t("The provider issues the invoice to the DIAN. Ask your provider for an API key for this business and paste it here; we'll never show it in full again.")}
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t("Provider")} htmlFor="f-prov">
              <Select id="f-prov" value={v.provider} onChange={(e) => cambiar("provider", e.target.value)}>
                {PROVEEDORES.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </Select>
            </Field>
            {v.provider && (
              <Field label={t("API key")} htmlFor="f-clave" help={pista ? t("Saved: …{pista}. Leave it empty to keep it.", { pista }) : t("No key saved yet.")}>
                <InputPassword id="f-clave" value={clave} onChange={(e) => setClave(e.target.value)} autoComplete="off" />
              </Field>
            )}
          </div>
          {v.provider && (
            <div>
              <Button type="button" variant="outline" onClick={probar} disabled={probando || pending}>
                <PlugZap aria-hidden className="h-4 w-4" />
                {probando ? t("Testing…") : t("Test connection")}
              </Button>
            </div>
          )}
        </fieldset>

        <div>
          <Button type="submit" disabled={pending}>
            {pending ? t("Saving…") : t("Save settings")}
          </Button>
        </div>
      </form>
    </div>
  );
}
