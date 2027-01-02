"use client";

import { useId, useState } from "react";
import Link from "next/link";

import { ReglasDelAgenteEditable } from "@/components/domain/agentes/reglas-del-agente";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { FormFeedback } from "@/components/ui/form-feedback";
import { RadioGroup } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import { cambiosDeVoz, type OpcionesDelCoordinador } from "@/lib/coordinador-voz";
import type { ReglasDelAgente } from "@/lib/reglas-y-tools-del-agente";
import { creditosEnPalabras, NIVELES_IA, type NivelIa } from "@/lib/nivel-ia";
import { RUTA_MEJORAR_PLAN, TEXTO_MEJORAR_PLAN } from "@/lib/plan-limite";
import { toast } from "@/lib/toast-store";
import { t, tr } from "@/lib/i18n";

async function guardarOpciones(cambios: Record<string, unknown>) {
  const res = await fetch("/api/coordinator", {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(cambios),
  });
  const cuerpo = (await res.json().catch(() => null)) as
    | (OpcionesDelCoordinador & { error?: string; code?: string; fields?: Record<string, string> })
    | null;
  return { ok: res.ok, status: res.status, cuerpo };
}

/**
 * Opciones propias del Coordinador (HU-AOS-98, ADR-0211): voz e identidad, horario, nivel de IA y reglas de la
 * recepción. No es un agente editable: cada sección escribe en el dato que ya lo gobierna y entra con la siguiente
 * publicación (el horario rige al guardar). Las tools y las habilidades del Coordinador siguen cerradas.
 */
export function OpcionesDelCoordinador({
  inicial,
  agenteId,
  puedeEditar,
  incluyeAvanzado = null,
}: {
  inicial: OpcionesDelCoordinador;
  agenteId: string;
  puedeEditar: boolean;
  incluyeAvanzado?: boolean | null;
}) {
  const id = useId();
  const [guardada, setGuardada] = useState(inicial);
  const [voz, setVoz] = useState({
    business_description: inicial.business_description,
    brand_voice: inicial.brand_voice,
  });
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const cambios = cambiosDeVoz(guardada, voz);
  const sinCambios = Object.keys(cambios).length === 0;

  async function guardarVoz() {
    setError(null);
    setGuardando(true);
    try {
      const r = await guardarOpciones(cambios);
      if (!r.ok || !r.cuerpo) {
        setError(r.cuerpo?.error ?? t("We couldn't save. Try again."));
        return;
      }
      setGuardada(r.cuerpo);
      toast.success(t("Voice saved. It takes effect with the next publish."));
    } catch {
      setError(t("No connection to the server. Try again."));
    } finally {
      setGuardando(false);
    }
  }

  async function elegirNivel(valor: string) {
    const nuevo = valor as NivelIa;
    if (nuevo === guardada.nivel_ia) return;
    const r = await guardarOpciones({ nivel_ia: nuevo }).catch(() => null);
    if (!r?.ok || !r.cuerpo) {
      toast.error(r?.cuerpo?.error ?? t("Couldn't change the AI level."));
      return;
    }
    setGuardada(r.cuerpo);
    toast.success(nuevo === "avanzado" ? t("Advanced level saved. It takes effect with the next publish.") : t("Standard level saved. It takes effect with the next publish."));
  }

  const bloqueado = incluyeAvanzado === false;
  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <p className="text-sm text-body">
        {t("The Coordinator receives all messages and passes them to your agents. It only chats itself when the business has no specialists; with specialists, these options don't show in the conversation. Its tools and skills are set by the system.")}
      </p>

      <section aria-labelledby={`${id}-voz`} className="flex flex-col gap-3 rounded-md border border-border-soft p-4">
        <h3 id={`${id}-voz`} className="text-sm font-medium text-headline">
          {t("Voice and identity")}
        </h3>
        <Field label={t("What your business does")} htmlFor={`${id}-desc`}>
          <Textarea
            id={`${id}-desc`}
            value={voz.business_description}
            maxLength={4000}
            disabled={!puedeEditar || guardando}
            onChange={(e) => setVoz((v) => ({ ...v, business_description: e.target.value }))}
          />
        </Field>
        <Field label={t("How your brand talks")} htmlFor={`${id}-voz-marca`}>
          <Textarea
            id={`${id}-voz-marca`}
            value={voz.brand_voice}
            maxLength={4000}
            disabled={!puedeEditar || guardando}
            onChange={(e) => setVoz((v) => ({ ...v, brand_voice: e.target.value }))}
          />
        </Field>
        <FormFeedback error={error} />
        {puedeEditar && (
          <div>
            <Button type="button" className="min-h-11" loading={guardando} disabled={sinCambios} onClick={() => void guardarVoz()}>
              {t("Save voice")}
            </Button>
          </div>
        )}
      </section>

      <section aria-labelledby={`${id}-nivel`} className="flex flex-col gap-3 rounded-md border border-border-soft p-4">
        <h3 id={`${id}-nivel`} className="text-sm font-medium text-headline">
          {t("Reception AI level")}
        </h3>
        <RadioGroup
          label={t("AI level")}
          name={`nivel-coordinador-${agenteId}`}
          value={guardada.nivel_ia}
          onValueChange={(v) => void elegirNivel(v)}
          disabled={!puedeEditar}
          options={NIVELES_IA.map((n) => ({
            value: n.value,
            label: `${n.label} · ${creditosEnPalabras(n.value)}`,
            description: n.value === "avanzado" && bloqueado ? t("Your plan doesn't include the Advanced level.") : n.descripcion,
            disabled: n.value === "avanzado" && bloqueado && guardada.nivel_ia !== "avanzado",
          }))}
        />
        {bloqueado && (
          <p className="text-sm text-body">
            {tr("Advanced comes with Premium and Enterprise. <0>{TEXTO_MEJORAR_PLAN}</0>", { TEXTO_MEJORAR_PLAN: TEXTO_MEJORAR_PLAN() }, [(dentro) => <Link href={RUTA_MEJORAR_PLAN} className="font-medium text-link underline underline-offset-2">{dentro}</Link>])}
          </p>
        )}
      </section>

      <section aria-labelledby={`${id}-horario`} className="flex flex-col gap-2 rounded-md border border-border-soft p-4">
        <h3 id={`${id}-horario`} className="text-sm font-medium text-headline">
          {t("Business hours")}
        </h3>
        <p className="text-sm text-body">
          {guardada.business_ranges.length === 0 ? t("No business hours: it serves at all times. These are the whole business's hours and they apply as soon as you save them.") : t("{length} time slot(s) in {business_tz}. These are the whole business's hours and they apply as soon as you save them.", { length: guardada.business_ranges.length, business_tz: guardada.business_tz })}
        </p>
        <div>
          <Button asChild variant="outline" className="min-h-11">
            <Link href="/settings?seccion=horario">{t("Edit the business hours")}</Link>
          </Button>
        </div>
      </section>

      {guardada.guardrails_problems && guardada.guardrails_problems.length > 0 && (
        <FormFeedback
          error={t("Some saved rules are no longer valid and block publishing: {guardrails_problems}. Fix or remove them.", { guardrails_problems: guardada.guardrails_problems.join("; ") })}
        />
      )}
      <ReglasDelAgenteEditable
        coordinador
        agenteId={agenteId}
        inicial={{ guardrails: guardada.guardrails as ReglasDelAgente["guardrails"], lock_version: 0 }}
        lockVersion={0}
        onGuardado={() => undefined}
        puedeEditar={puedeEditar}
        acciones={[]}
      />
    </div>
  );
}
