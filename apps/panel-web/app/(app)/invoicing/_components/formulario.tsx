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

const URL_AJUSTES = "/api/pack/invoicing/settings";

const PROVEEDORES = [
  { value: "", label: "Sin proveedor: comprobante interno" },
  { value: "simulado", label: "Proveedor de pruebas (simulado)" },
];

const FALTANTES: Record<string, string> = {
  tax_id: "el NIT o documento",
  legal_name: "la razón social",
  tax_regime: "el régimen",
  address: "la dirección",
  billing_email: "el correo de facturación",
  provider: "el proveedor",
  credentials: "las credenciales del proveedor",
};

const PRUEBA: Record<string, string> = {
  sin_credenciales: "Escribe las credenciales para probarlas.",
  credenciales_invalidas: "El proveedor no aceptó las credenciales.",
};

async function guardar(cuerpo: Record<string, unknown>): Promise<ActionResult> {
  const res = await fetch(URL_AJUSTES, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo) });
  if (res.ok) return { ok: true, success: "Configuración guardada." };
  const json = (await res.json().catch(() => ({}))) as { error?: string };
  return { ok: false, status: res.status, error: json.error ?? "No se pudo guardar." };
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
      if (res.ok && json.ok) toast.success("La conexión funciona.");
      else toast.error(res.ok ? (PRUEBA[json.code ?? ""] ?? "No se pudo conectar con el proveedor.") : (json.error ?? "No se pudo probar la conexión."));
    } finally {
      setProbando(false);
    }
  }

  const falta = ajustes.missing.map((m) => FALTANTES[m] ?? m);

  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby="estado-fact" className="flex flex-col gap-2 rounded-lg border border-border-soft bg-surface px-5 py-4">
        <h2 id="estado-fact" className="font-display text-sh-block text-headline">
          {ajustes.enabled ? "La facturación está encendida" : "La facturación está apagada"}
        </h2>
        <p className="text-sm text-body">
          {ajustes.document_kind === "factura_electronica"
            ? "Se emitirán facturas electrónicas con tu proveedor."
            : "Sin proveedor se emite un comprobante interno, que no es una factura electrónica ante la DIAN."}
        </p>
        {falta.length > 0 && <p className="text-sm text-body">Para encenderla falta: {falta.join(", ")}.</p>}
        {puedeEncender ? (
          <div>
            <Button type="button" variant={ajustes.enabled ? "outline" : "default"} disabled={pending || (!ajustes.enabled && falta.length > 0)} onClick={() => encender(!ajustes.enabled)}>
              {ajustes.enabled ? "Apagar facturación" : "Encender facturación"}
            </Button>
          </div>
        ) : (
          <p className="text-sm text-text-soft">Por ahora un admin de plataforma enciende y apaga la facturación.</p>
        )}
      </section>

      <form onSubmit={enviar} className="flex flex-col gap-6">
        <fieldset className="flex flex-col gap-4 rounded-lg border border-border-soft bg-surface px-5 py-4">
          <legend className="px-1 font-display text-sh-block text-headline">Datos fiscales del negocio</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Tipo de documento" htmlFor="f-tipo">
              <Select id="f-tipo" value={v.tax_id_type} onChange={(e) => cambiar("tax_id_type", e.target.value)}>
                <option value="nit">NIT</option>
                <option value="cc">Cédula de ciudadanía</option>
                <option value="ce">Cédula de extranjería</option>
              </Select>
            </Field>
            <Field label="Número" htmlFor="f-nit">
              <Input id="f-nit" value={v.tax_id} onChange={(e) => cambiar("tax_id", e.target.value)} maxLength={20} autoComplete="off" />
            </Field>
            <Field label="Razón social" htmlFor="f-razon">
              <Input id="f-razon" value={v.legal_name} onChange={(e) => cambiar("legal_name", e.target.value)} maxLength={160} />
            </Field>
            <Field label="Régimen" htmlFor="f-regimen">
              <Input id="f-regimen" value={v.tax_regime} onChange={(e) => cambiar("tax_regime", e.target.value)} maxLength={80} />
            </Field>
            <Field label="Dirección" htmlFor="f-dir">
              <Input id="f-dir" value={v.address} onChange={(e) => cambiar("address", e.target.value)} maxLength={240} />
            </Field>
            <Field label="Correo de facturación" htmlFor="f-correo">
              <Input id="f-correo" type="email" value={v.billing_email} onChange={(e) => cambiar("billing_email", e.target.value)} maxLength={320} />
            </Field>
          </div>
          <Checkbox id="f-iva" label="Soy responsable de IVA" checked={v.vat_responsible} onCheckedChange={(c) => cambiar("vat_responsible", c)} />
        </fieldset>

        <fieldset className="flex flex-col gap-4 rounded-lg border border-border-soft bg-surface px-5 py-4">
          <legend className="px-1 font-display text-sh-block text-headline">Cómo se emite</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Modo" htmlFor="f-modo" help="Con «Aprobar», nada se emite sin que lo apruebes en la bandeja.">
              <Select id="f-modo" value={v.mode} onChange={(e) => cambiar("mode", e.target.value)}>
                <option value="aprobar">Aprobar cada documento</option>
                <option value="automatico">Automático</option>
              </Select>
            </Field>
            <Field label="Prefijo" htmlFor="f-prefijo" help="Letras o números que abren cada número (máx. 12).">
              <Input id="f-prefijo" value={v.prefix} onChange={(e) => cambiar("prefix", e.target.value)} maxLength={12} />
            </Field>
            <Field label="Plazo para completar datos (horas)" htmlFor="f-plazo">
              <Input id="f-plazo" type="number" min={1} max={720} value={v.data_deadline_hours} onChange={(e) => cambiar("data_deadline_hours", e.target.value)} />
            </Field>
          </div>
          <Checkbox
            id="f-final"
            label="Permitir emitir a «consumidor final» si el cliente no da sus datos"
            checked={v.allow_final_consumer}
            onCheckedChange={(c) => cambiar("allow_final_consumer", c)}
          />
          <Field label="Mensaje al enviar el documento (opcional)" htmlFor="f-mensaje">
            <Input id="f-mensaje" value={v.delivery_message} onChange={(e) => cambiar("delivery_message", e.target.value)} maxLength={500} />
          </Field>
        </fieldset>

        <fieldset className="flex flex-col gap-4 rounded-lg border border-border-soft bg-surface px-5 py-4">
          <legend className="px-1 font-display text-sh-block text-headline">Proveedor de facturación electrónica</legend>
          <p className="text-sm text-body">
            El proveedor emite la factura ante la DIAN. Pídele a tu proveedor una clave de API para este negocio y pégala aquí; nunca la
            volveremos a mostrar completa.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Proveedor" htmlFor="f-prov">
              <Select id="f-prov" value={v.provider} onChange={(e) => cambiar("provider", e.target.value)}>
                {PROVEEDORES.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </Select>
            </Field>
            {v.provider && (
              <Field label="Clave de API" htmlFor="f-clave" help={pista ? `Guardada: …${pista}. Déjala vacía para conservarla.` : "Aún no hay una clave guardada."}>
                <InputPassword id="f-clave" value={clave} onChange={(e) => setClave(e.target.value)} autoComplete="off" />
              </Field>
            )}
          </div>
          {v.provider && (
            <div>
              <Button type="button" variant="outline" onClick={probar} disabled={probando || pending}>
                <PlugZap aria-hidden className="h-4 w-4" />
                {probando ? "Probando…" : "Probar conexión"}
              </Button>
            </div>
          )}
        </fieldset>

        <div>
          <Button type="submit" disabled={pending}>
            {pending ? "Guardando…" : "Guardar configuración"}
          </Button>
        </div>
      </form>
    </div>
  );
}
