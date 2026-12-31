"use client";

import { useState } from "react";
import Link from "next/link";

import { RadioGroup } from "@/components/ui/radio-group";
import { creditosEnPalabras, NIVELES_IA, SE_APLICA_AL_PUBLICAR, type NivelIa } from "@/lib/nivel-ia";
import { RUTA_MEJORAR_PLAN, TEXTO_MEJORAR_PLAN } from "@/lib/plan-limite";
import { useAction } from "@/lib/use-action";
import { t, tr } from "@/lib/i18n";

/**
 * Nivel de IA de un agente especialista (HU-BILL-24, HU-BILL-27): Estándar o Avanzado con su gasto
 * aproximado, nunca el modelo. Se guarda al elegir (PATCH del agente) y corre al publicar.
 *
 * `incluyeAvanzado`: `false` atenúa Avanzado con «Mejorar mi plan»; `null` (plan sin leer) no bloquea y,
 * si el plan no lo incluye, el 409 `plan_nivel_ia_not_included` llega como toast con «Mejorar mi plan».
 */
export function NivelDeIa({
  agenteId,
  inicial,
  incluyeAvanzado,
  puedeEditar,
  onCambio,
}: {
  agenteId: string;
  inicial: NivelIa;
  incluyeAvanzado: boolean | null;
  puedeEditar: boolean;
  /** Se llama con el nivel que quedó guardado (el recorrido actualiza su línea sin recargar). */
  onCambio?: (nivel: NivelIa) => void;
}) {
  const [nivel, setNivel] = useState<NivelIa>(inicial);
  const { run, pending } = useAction({ refresh: false });
  const bloqueado = incluyeAvanzado === false;

  async function elegir(valor: string) {
    const nuevo = valor as NivelIa;
    if (nuevo === nivel) return;
    const previo = nivel;
    setNivel(nuevo);
    await run(async () => {
      const res = await fetch(`/api/agent-editor/${agenteId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nivel_ia: nuevo }),
      }).catch((e: unknown) => {
        setNivel(previo);
        throw e;
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string; code?: string };
      if (!res.ok) {
        // La API no escribió nada (409 del plan, Coordinador…): vuelve el nivel que había.
        setNivel(previo);
        return { ok: false, status: res.status, error: json.error ?? t("Couldn't change the AI level."), code: json.code };
      }
      onCambio?.(nuevo);
      return { ok: true, success: nuevo === "avanzado" ? t("Advanced level saved. It applies on publish.") : t("Standard level saved. It applies on publish.") };
    });
  }

  return (
    <div className="flex max-w-xl flex-col gap-3">
      <RadioGroup
        label={t("AI level")}
        name={`nivel-ia-${agenteId}`}
        value={nivel}
        onValueChange={elegir}
        disabled={!puedeEditar || pending}
        options={NIVELES_IA.map((n) => ({
          value: n.value,
          label: `${n.label} · ${creditosEnPalabras(n.value)}`,
          description: n.value === "avanzado" && bloqueado ? t("Your plan doesn't include the Advanced level.") : n.descripcion,
          // El nivel vigente nunca se atenúa: si el plan ya no lo incluye, se puede volver a Estándar.
          disabled: n.value === "avanzado" && bloqueado && nivel !== "avanzado",
        }))}
      />
      {bloqueado && (
        <p className="text-sm text-body">
          {nivel === "avanzado" ? tr("Your plan no longer includes Advanced: this agent serves on Standard. <0>{TEXTO_MEJORAR_PLAN}</0>", { TEXTO_MEJORAR_PLAN: TEXTO_MEJORAR_PLAN() }, [(dentro) => <Link href={RUTA_MEJORAR_PLAN} className="font-medium text-link underline underline-offset-2">{dentro}</Link>]) : tr("Advanced comes with Premium and Enterprise. <0>{TEXTO_MEJORAR_PLAN}</0>", { TEXTO_MEJORAR_PLAN: TEXTO_MEJORAR_PLAN() }, [(dentro) => <Link href={RUTA_MEJORAR_PLAN} className="font-medium text-link underline underline-offset-2">{dentro}</Link>])}
        </p>
      )}
      <p className="text-xs text-text-soft">{SE_APLICA_AL_PUBLICAR()}</p>
    </div>
  );
}
