"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Field } from "@/components/ui/field";
import { FormFeedback } from "@/components/ui/form-feedback";
import { InputNumero } from "@/components/ui/input-numero";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { ReferidosProgramaOut } from "@/lib/api/types";
import { formatNumber } from "@/lib/format";
import {
  CAMPOS_ENTEROS,
  MOTIVO_MAX,
  PLANES_CON_RECOMPENSA,
  PLANES_MINIMOS,
  PROVEEDORES,
  cambiosDelPrograma,
  validarPrograma,
  valoresIniciales,
  type ErrorDelBff,
  type ValoresDelPrograma,
} from "@/lib/referidos-plataforma";
import { toast } from "@/lib/toast-store";

const NOMBRE_DE_PLAN: Record<string, string> = { basic: "Básico", premium: "Premium", empresarial: "Empresarial" };

/**
 * Parámetros del programa y recompensas por plan (HU-REF-12). Solo se envía lo que cambió; el servidor
 * valida rangos y el techo por abono (400 `recompensa_sobre_techo`) y devuelve los errores por campo.
 */
export function FormularioDelPrograma({ programa }: { programa: ReferidosProgramaOut }) {
  const router = useRouter();
  const [v, setV] = useState<ValoresDelPrograma>(() => valoresIniciales(programa));
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [campos, setCampos] = useState<Record<string, string>>({});
  const cambios = useMemo(() => cambiosDelPrograma(programa, v), [programa, v]);

  async function guardar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!cambios || enviando) return;
    const problemas = validarPrograma(v, programa.techo_recompensa);
    if (problemas.length) return setError(problemas.join(" "));
    setEnviando(true);
    setError(null);
    setCampos({});
    const res = await fetch("/api/platform/referidos/programa", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(cambios),
    }).catch(() => null);
    setEnviando(false);
    if (!res) return setError("No se pudo contactar el servidor.");
    if (!res.ok) {
      const json = (await res.json().catch(() => null)) as ErrorDelBff;
      setCampos(json?.fields ?? {});
      return setError(json?.error ?? "No se pudo guardar la configuración.");
    }
    toast.success("Configuración guardada.");
    setV((actual) => ({ ...actual, motivo: "" }));
    router.refresh();
  }

  const setEntero = (clave: keyof ValoresDelPrograma["enteros"], valor: number) =>
    setV((a) => ({ ...a, enteros: { ...a.enteros, [clave]: valor } }));

  return (
    <Card>
      <CardHeader>
        <CardTitle as="h2">Configuración del programa</CardTitle>
        <CardDescription>
          Versión {programa.version}
          {programa.actualizado_por ? ` · última edición de ${programa.actualizado_por}` : ""}. Los cambios aplican a los referidos que
          califiquen desde ahora: lo ya congelado no se recalcula.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={guardar} className="flex flex-col gap-6" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            {CAMPOS_ENTEROS.map((c) => (
              <Field key={c.clave} label={`${c.etiqueta} (${c.unidad})`} htmlFor={`ref-${c.clave}`} help={c.ayuda} error={campos[c.clave]}>
                <InputNumero id={`ref-${c.clave}`} value={v.enteros[c.clave]} min={c.min} onValueChange={(n) => setEntero(c.clave, n)} />
              </Field>
            ))}
          </div>

          <fieldset className="flex flex-col gap-2">
            <legend className="text-sm font-medium text-headline">Medios de pago que califican</legend>
            <p className="text-xs text-text-soft">Solo un primer pago hecho por estos medios cuenta para el programa.</p>
            {PROVEEDORES.map((p) => (
              <Checkbox
                key={p.value}
                id={`ref-prov-${p.value}`}
                label={p.label}
                checked={v.proveedores.includes(p.value)}
                onCheckedChange={(on) =>
                  setV((a) => ({ ...a, proveedores: on ? [...a.proveedores, p.value] : a.proveedores.filter((x) => x !== p.value) }))
                }
              />
            ))}
            {campos.proveedores_que_califican && <FormFeedback error={campos.proveedores_que_califican} />}
          </fieldset>

          <Field label="Plan mínimo del referidor" htmlFor="ref-plan-minimo" help="Plan que debe tener quien refiere para ganar créditos." error={campos.referidor_plan_minimo}>
            <Select id="ref-plan-minimo" value={v.referidor_plan_minimo} onChange={(e) => setV((a) => ({ ...a, referidor_plan_minimo: e.target.value }))}>
              {PLANES_MINIMOS.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
              {!PLANES_MINIMOS.some((p) => p.value === v.referidor_plan_minimo) && <option value={v.referidor_plan_minimo}>{v.referidor_plan_minimo}</option>}
            </Select>
          </Field>

          <fieldset className="flex flex-col gap-3">
            <legend className="text-sm font-medium text-headline">Recompensas por plan (créditos de regalo)</legend>
            <p className="text-xs text-text-soft">
              Lo que se congela al calificar el referido, según el plan que paga. Techo por abono: {formatNumber(programa.techo_recompensa)} créditos.
            </p>
            <div className="grid gap-3 sm:grid-cols-3">
              {PLANES_CON_RECOMPENSA.map((plan) => (
                <div key={plan} className="flex flex-col gap-3 rounded-md border border-border-soft p-3">
                  <p className="text-sm font-medium text-headline">{NOMBRE_DE_PLAN[plan]}</p>
                  <Field label="Referidor" htmlFor={`ref-rec-${plan}-referidor`} error={campos[`recompensas.${plan}.referidor`] ?? campos[`recompensas.${plan}`]}>
                    <InputNumero
                      id={`ref-rec-${plan}-referidor`}
                      value={v.recompensas[plan].referidor}
                      min={0}
                      max={programa.techo_recompensa}
                      onValueChange={(n) => setV((a) => ({ ...a, recompensas: { ...a.recompensas, [plan]: { ...a.recompensas[plan], referidor: n } } }))}
                    />
                  </Field>
                  <Field label="Referido" htmlFor={`ref-rec-${plan}-referido`} error={campos[`recompensas.${plan}.referido`]}>
                    <InputNumero
                      id={`ref-rec-${plan}-referido`}
                      value={v.recompensas[plan].referido}
                      min={0}
                      max={programa.techo_recompensa}
                      onValueChange={(n) => setV((a) => ({ ...a, recompensas: { ...a.recompensas, [plan]: { ...a.recompensas[plan], referido: n } } }))}
                    />
                  </Field>
                </div>
              ))}
            </div>
          </fieldset>

          <Field label="Motivo del cambio (opcional)" htmlFor="ref-motivo" help="Queda en la auditoría.">
            <Textarea id="ref-motivo" value={v.motivo} maxLength={MOTIVO_MAX} onChange={(e) => setV((a) => ({ ...a, motivo: e.target.value }))} className="min-h-16" />
          </Field>

          <FormFeedback error={error} />
          <div className="flex flex-wrap items-center justify-end gap-3">
            {!cambios && <span className="text-sm text-text-soft">Sin cambios por guardar.</span>}
            <Button type="submit" variant="accent" loading={enviando} disabled={!cambios || enviando}>
              Guardar configuración
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
