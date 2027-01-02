"use client";

import { useState } from "react";
import { Plus, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  FRASES_SUGERIDAS_PROHIBIDAS,
  FRASE_MAX,
  MAX_PROHIBIDAS,
  MOTIVOS_DE_ESCALAR,
  agregarFrase,
  type EstadoDelAsistente,
  type MotivoDeEscalar,
} from "@/lib/onboarding";

import { FichaMultiple, GrupoDeOpciones } from "@/components/ui/elegibles";
import { SelectorDeHorario } from "./selector-de-horario";
import { quoted, t } from "@/lib/i18n";

/** Paso 3: horario del comercio (informativo: el agente responde siempre), cuándo pasar a una persona y qué no decir. */
export function PasoReglas({
  estado,
  onCambiar,
}: {
  estado: EstadoDelAsistente;
  onCambiar: (cambios: Partial<EstadoDelAsistente>) => void;
}) {
  const [nueva, setNueva] = useState("");

  function alternarMotivo(id: MotivoDeEscalar, on: boolean) {
    onCambiar({ motivos: on ? [...estado.motivos, id] : estado.motivos.filter((m) => m !== id) });
  }

  function agregar(frase: string) {
    onCambiar({ prohibidas: agregarFrase(estado.prohibidas, frase) });
    setNueva("");
  }

  const sugeridas = FRASES_SUGERIDAS_PROHIBIDAS.filter((f) => !estado.prohibidas.some((p) => p.toLowerCase() === f.toLowerCase()));

  return (
    <div className="flex flex-col gap-10">
      <section aria-labelledby="onb-horario" className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h3 id="onb-horario" className="font-display text-base font-semibold text-headline">
            {t("Your team's hours")}
          </h3>
          <p className="text-sm text-body">
            {t("Your agent replies 24 hours a day. These hours let it know when you and your team can help.")}
          </p>
        </div>
        <SelectorDeHorario valor={estado.horario} onCambiar={(horario) => onCambiar({ horario })} />
      </section>

      <GrupoDeOpciones titulo={t("When should it hand off to a person?")} ayuda={t("Choose all that apply.")}>
        {MOTIVOS_DE_ESCALAR.map((m) => (
          <FichaMultiple key={m.id} elegida={estado.motivos.includes(m.id)} onCambiar={(on) => alternarMotivo(m.id, on)}>
            {m.titulo}
          </FichaMultiple>
        ))}
      </GrupoDeOpciones>

      <section aria-labelledby="onb-prohibidas" className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <h3 id="onb-prohibidas" className="font-display text-base font-semibold text-headline">
            {t("What it shouldn't say")}
          </h3>
          <p className="text-sm text-text-soft">{t("Tap a suggestion or write your own.")}</p>
        </div>
        {estado.prohibidas.length > 0 && (
          <ul className="flex flex-wrap gap-2" aria-label={t("Phrases it won't say")}>
            {estado.prohibidas.map((f) => (
              <li key={f}>
                <button
                  type="button"
                  onClick={() => onCambiar({ prohibidas: estado.prohibidas.filter((p) => p !== f) })}
                  aria-label={t("Remove “{f}”", { f })}
                  className="flex min-h-11 items-center gap-2 rounded-full border border-focus bg-focus/15 px-4 text-sm text-headline"
                >
                  {quoted(f)}
                  <X className="h-4 w-4" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        )}
        {sugeridas.length > 0 && (
          <div className="flex flex-wrap gap-2" role="group" aria-label={t("Suggestions")}>
            {sugeridas.map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => agregar(f)}
                className="flex min-h-11 items-center gap-2 rounded-full border border-dashed border-control-border px-4 text-sm text-body hover:border-focus/60"
              >
                <Plus className="h-4 w-4" aria-hidden />
                {f}
              </button>
            ))}
          </div>
        )}
        <form
          className="flex max-w-md gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            agregar(nueva);
          }}
        >
          <Input
            aria-label={t("Another phrase it shouldn't say")}
            value={nueva}
            maxLength={FRASE_MAX}
            placeholder={t("Another phrase…")}
            disabled={estado.prohibidas.length >= MAX_PROHIBIDAS}
            onChange={(e) => setNueva(e.target.value)}
          />
          <Button type="submit" variant="outline" disabled={!nueva.trim() || estado.prohibidas.length >= MAX_PROHIBIDAS}>
            {t("Add")}
          </Button>
        </form>
      </section>
    </div>
  );
}
