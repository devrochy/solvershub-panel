"use client";

import { FichaMultiple, FichaUnica, GrupoDeOpciones } from "@/components/ui/elegibles";
import {
  BLOQUES_DE_HORAS,
  DIAS,
  PRESETS_DE_DIAS,
  resumenDeHorario,
  type HorarioElegido,
} from "@/lib/onboarding";
import { t, tr } from "@/lib/i18n";

const hora = (h: string) => `${Number(h.slice(0, 2))}:${h.slice(3)}`;

/**
 * Horario de atención del comercio por clics: un atajo de días, los días a mano y un bloque de horas.
 * Es el horario de tu equipo; el agente responde las 24 horas.
 */
export function SelectorDeHorario({
  valor,
  onCambiar,
}: {
  valor: HorarioElegido | null;
  onCambiar: (horario: HorarioElegido | null) => void;
}) {
  const actual: HorarioElegido = valor ?? { dias: [], bloque: null };
  const presetElegido = PRESETS_DE_DIAS.find(
    (p) => p.dias.length === actual.dias.length && p.dias.every((d) => actual.dias.includes(d)),
  );
  const resumen = valor ? resumenDeHorario(valor) : "";

  return (
    <div className="flex flex-col gap-5">
      <GrupoDeOpciones titulo={t("Which days is your team available?")}>
        {PRESETS_DE_DIAS.map((p) => (
          <FichaUnica
            key={p.id}
            nombre="horario-preset"
            valor={p.id}
            elegida={presetElegido?.id === p.id}
            onElegir={() => onCambiar({ ...actual, dias: p.dias })}
          >
            {p.titulo}
          </FichaUnica>
        ))}
      </GrupoDeOpciones>
      <GrupoDeOpciones titulo={t("Adjust the days")} className="gap-1.5">
        {DIAS.map((dia, i) => (
          <FichaMultiple
            key={dia}
            elegida={actual.dias.includes(i)}
            onCambiar={(on) =>
              onCambiar({ ...actual, dias: on ? [...actual.dias, i].sort((a, b) => a - b) : actual.dias.filter((d) => d !== i) })
            }
          >
            {dia}
          </FichaMultiple>
        ))}
      </GrupoDeOpciones>
      <GrupoDeOpciones titulo={t("What hours?")}>
        {BLOQUES_DE_HORAS.map((b) => (
          <FichaUnica
            key={b.id}
            nombre="horario-bloque"
            valor={b.id}
            elegida={actual.bloque === b.id}
            onElegir={() => onCambiar({ ...actual, bloque: b.id })}
          >
            {b.id === "todo" ? b.titulo : t("{titulo} · {desde} to {hasta}", { titulo: b.titulo, desde: hora(b.desde), hasta: hora(b.hasta) })}
          </FichaUnica>
        ))}
      </GrupoDeOpciones>
      <p className="text-sm text-body" aria-live="polite">
        {resumen ? (
          <>
            {tr("Your team is available: <0>{resumen}</0>. Your agent always replies.", { resumen }, [(dentro) => <span className="font-medium text-headline">{dentro}</span>])}
          </>
        ) : (
          t("No business hours: the agent won't mention when your team is available.")
        )}
      </p>
      {valor && (
        <button type="button" onClick={() => onCambiar(null)} className="self-start text-sm text-link underline underline-offset-2">
          {t("I'd rather not set business hours")}
        </button>
      )}
    </div>
  );
}
