"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";

import { AvisoSoloLectura, ControlesEditables } from "@/app/(app)/settings/_components/solo-lectura";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { InputNumero } from "@/components/ui/input-numero";
import { RadioGroup } from "@/components/ui/radio-group";
import { SegmentedControl } from "@/components/ui/segmented-control";
import type { BrainSettings, CatalogoConfig } from "@/lib/api/types";
import { ayudaDelCatalogo, indexarCatalogo } from "@/lib/catalogo-config";
import { useAvisarCambios } from "@/lib/cambios-sin-guardar";
import { TEMPERATURAS, cercano } from "@/lib/configuracion-resumen";
import { igualProfundo } from "@/lib/configuracion-secciones";
import { NIVELES_IA, creditosEnPalabras, type NivelIa } from "@/lib/nivel-ia";
import { RUTA_MEJORAR_PLAN, TEXTO_MEJORAR_PLAN } from "@/lib/plan-limite";
import { useAction } from "@/lib/use-action";
import { t, tr } from "@/lib/i18n";

/**
 * Formulario del Cerebro: los valores con los que nacen los agentes nuevos (ADR-0223). No cambia los agentes que
 * ya existen y no muestra modelos a nadie: el negocio elige el nivel de IA y el core lo traduce al modelo
 * (ADR-0210 §5). La API manda los modelos vacíos y los ignora al guardar; el primario vacío, obligatorio en
 * `BrainUpdate`, viaja tal cual sin cambiar nada.
 *
 * `incluyeAvanzado`: `false` atenúa Avanzado con «Mejorar mi plan»; `null` (plan sin leer) no bloquea y decide el 409
 * `plan_nivel_ia_not_included` de la API.
 */
export function BrainForm({
  brain,
  catalogo = null,
  puedeEditar = true,
  incluyeAvanzado = null,
  onGuardado,
}: {
  brain: BrainSettings;
  catalogo?: CatalogoConfig | null;
  puedeEditar?: boolean;
  incluyeAvanzado?: boolean | null;
  /** Tras guardar bien: el cajón se cierra. */
  onGuardado?: () => void;
}) {
  const indice = useMemo(() => indexarCatalogo(catalogo), [catalogo]);
  const ayuda = (clave: string, respaldo: string) => ayudaDelCatalogo(indice, clave, respaldo);
  const [values, setValues] = useState(brain);
  const [guardado, setGuardado] = useState(brain);
  const { run, pending } = useAction();
  const bloqueado = incluyeAvanzado === false;
  useAvisarCambios("cerebro", !igualProfundo(values, guardado));

  const set = <K extends keyof BrainSettings>(key: K, value: BrainSettings[K]) =>
    setValues((prev) => ({ ...prev, [key]: value }));

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const ok = await run(async () => {
      const res = await fetch("/api/settings/brain", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string; code?: string };
      if (!res.ok) return { ok: false, status: res.status, error: json.error ?? t("Couldn't save the brain."), code: json.code };
      setGuardado(values);
      return { ok: true, success: t("Brain saved.") };
    });
    if (ok) onGuardado?.();
  }

  return (
    <Card>
      <CardContent className="pt-5">
        <form onSubmit={onSubmit} className="flex flex-col gap-6">
          <ControlesEditables puedeEditar={puedeEditar} className="flex flex-col gap-6">
          <p className="rounded-md border border-border-soft bg-surface-muted px-3 py-2 text-sm text-body">
            {t("This doesn't change your current agents; each one is adjusted on its page.")}
          </p>
          <div className="flex max-w-xl flex-col gap-3">
            <RadioGroup
              label={t("AI level for new agents")}
              name="nivel-ia-defecto"
              value={values.nivel_ia}
              onValueChange={(v) => set("nivel_ia", v as NivelIa)}
              options={NIVELES_IA.map((n) => ({
                value: n.value,
                label: `${n.label} · ${creditosEnPalabras(n.value)}`,
                description: n.value === "avanzado" && bloqueado ? t("Your plan doesn't include the Advanced level.") : n.descripcion,
                // El valor guardado nunca se atenúa: si el plan ya no lo incluye, se puede volver a Estándar.
                disabled: n.value === "avanzado" && bloqueado && values.nivel_ia !== "avanzado",
              }))}
            />
            {bloqueado && (
              <p className="text-sm text-body">
                {values.nivel_ia === "avanzado" ? tr("Your plan no longer includes Advanced: new agents start on Standard. <0>{TEXTO_MEJORAR_PLAN}</0>", { TEXTO_MEJORAR_PLAN: TEXTO_MEJORAR_PLAN() }, [(dentro) => <Link href={RUTA_MEJORAR_PLAN} className="font-medium text-link underline underline-offset-2">{dentro}</Link>]) : tr("Advanced comes with Premium and Enterprise. <0>{TEXTO_MEJORAR_PLAN}</0>", { TEXTO_MEJORAR_PLAN: TEXTO_MEJORAR_PLAN() }, [(dentro) => <Link href={RUTA_MEJORAR_PLAN} className="font-medium text-link underline underline-offset-2">{dentro}</Link>])}
              </p>
            )}
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="flex flex-col gap-2 md:col-span-2">
              <span className="text-sh-label font-medium text-body">{t("How replies come out")}</span>
              <SegmentedControl
                label={t("How replies come out")}
                options={TEMPERATURAS.map((o) => ({ value: o.value, label: o.label }))}
                value={cercano(TEMPERATURAS, values.model_temperature, (o) => o.valor).valor === values.model_temperature ? cercano(TEMPERATURAS, values.model_temperature, (o) => o.valor).value : ""}
                onChange={(v) => set("model_temperature", Number(v))}
                className="self-start"
              />
              <p className="text-xs text-text-soft">{t("Precise: almost always the same, best for serving customers. Creative: more varied.")}</p>
            </div>
            <Field
              label={t("Exact temperature (0 to 2)")}
              htmlFor="model_temperature"
              help={ayuda("model_temperature", t("How varied the replies are: near 0 the assistant is more predictable and near 2 more creative. A low value works best for serving customers."))}
            >
              <InputNumero
                id="model_temperature"
                decimal
                step={0.1}
                min={0}
                max={2}
                value={values.model_temperature}
                onValueChange={(n) => set("model_temperature", n)}
              />
            </Field>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <Field
              label={t("Max. tool calls per turn")}
              htmlFor="policy_max_tool_calls"
              help={ayuda("policy_max_tool_calls", t("How many times it can use a tool (book, look up, charge…) to reply to a single message. Between 1 and 50."))}
            >
              <InputNumero
                id="policy_max_tool_calls"
                min={1}
                max={50}
                value={values.policy_max_tool_calls}
                onValueChange={(n) => set("policy_max_tool_calls", n)}
              />
            </Field>
            <Field
              label={t("Budget per conversation")}
              htmlFor="policy_budget"
              help={ayuda("policy_budget", t("In dollars: the assistant stops working on a conversation once it reaches this spend."))}
            >
              <InputNumero
                id="policy_budget"
                decimal
                step={0.1}
                min={0}
                value={values.policy_budget}
                onValueChange={(n) => set("policy_budget", n)}
              />
            </Field>
          </div>
          </ControlesEditables>

          {puedeEditar ? (
            <div>
              <Button type="submit" variant="accent" loading={pending}>
                {t("Save")}
              </Button>
            </div>
          ) : (
            <AvisoSoloLectura />
          )}
        </form>
      </CardContent>
    </Card>
  );
}
