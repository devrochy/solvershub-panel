"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";

import { AvisoSoloLectura, ControlesEditables } from "@/app/(app)/configuracion/_components/solo-lectura";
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
      if (!res.ok) return { ok: false, status: res.status, error: json.error ?? "No se pudo guardar el cerebro.", code: json.code };
      setGuardado(values);
      return { ok: true, success: "Cerebro guardado." };
    });
    if (ok) onGuardado?.();
  }

  return (
    <Card>
      <CardContent className="pt-5">
        <form onSubmit={onSubmit} className="flex flex-col gap-6">
          <ControlesEditables puedeEditar={puedeEditar} className="flex flex-col gap-6">
          <p className="rounded-md border border-border-soft bg-surface-muted px-3 py-2 text-sm text-body">
            Esto no cambia tus agentes actuales; cada uno se ajusta en su ficha.
          </p>
          <div className="flex max-w-xl flex-col gap-3">
            <RadioGroup
              label="Nivel de IA de los agentes nuevos"
              name="nivel-ia-defecto"
              value={values.nivel_ia}
              onValueChange={(v) => set("nivel_ia", v as NivelIa)}
              options={NIVELES_IA.map((n) => ({
                value: n.value,
                label: `${n.label} · ${creditosEnPalabras(n.value)}`,
                description: n.value === "avanzado" && bloqueado ? "Tu plan no incluye el nivel Avanzado." : n.descripcion,
                // El valor guardado nunca se atenúa: si el plan ya no lo incluye, se puede volver a Estándar.
                disabled: n.value === "avanzado" && bloqueado && values.nivel_ia !== "avanzado",
              }))}
            />
            {bloqueado && (
              <p className="text-sm text-body">
                {values.nivel_ia === "avanzado" ? "Tu plan ya no incluye Avanzado: los agentes nuevos nacen en Estándar. " : "Avanzado viene en Premium y Empresarial. "}
                <Link href={RUTA_MEJORAR_PLAN} className="font-medium text-link underline underline-offset-2">
                  {TEXTO_MEJORAR_PLAN}
                </Link>
              </p>
            )}
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="flex flex-col gap-2 md:col-span-2">
              <span className="text-sh-label font-medium text-body">Cómo salen las respuestas</span>
              <SegmentedControl
                label="Cómo salen las respuestas"
                options={TEMPERATURAS.map((o) => ({ value: o.value, label: o.label }))}
                value={cercano(TEMPERATURAS, values.model_temperature, (o) => o.valor).valor === values.model_temperature ? cercano(TEMPERATURAS, values.model_temperature, (o) => o.valor).value : ""}
                onChange={(v) => set("model_temperature", Number(v))}
                className="self-start"
              />
              <p className="text-xs text-text-soft">Precisas: casi siempre igual, lo mejor para atender clientes. Creativas: más variadas.</p>
            </div>
            <Field
              label="Temperatura exacta (de 0 a 2)"
              htmlFor="model_temperature"
              help={ayuda("model_temperature", "Qué tan variadas son las respuestas: cerca de 0 el asistente es más predecible y cerca de 2 más creativo. Para atender clientes conviene un valor bajo.")}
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
              label="Máx. llamadas a herramientas por turno"
              htmlFor="policy_max_tool_calls"
              help={ayuda("policy_max_tool_calls", "Cuántas veces puede usar una herramienta (agendar, consultar, cobrar…) para responder un solo mensaje. Entre 1 y 50.")}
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
              label="Presupuesto por conversación"
              htmlFor="policy_budget"
              help={ayuda("policy_budget", "En dólares: el asistente deja de trabajar en una conversación al llegar a este gasto.")}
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
                Guardar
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
