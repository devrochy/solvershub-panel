"use client";

import { useMemo, useState, type FormEvent } from "react";
import { ChevronDown } from "lucide-react";

import { AvisoSoloLectura, ControlesEditables } from "@/app/(app)/settings/_components/solo-lectura";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { InputNumero } from "@/components/ui/input-numero";
import { SegmentedControl } from "@/components/ui/segmented-control";
import type { CatalogoConfig } from "@/lib/api/types";
import { ayudaDelCatalogo, indexarCatalogo } from "@/lib/catalogo-config";
import { useAvisarCambios } from "@/lib/cambios-sin-guardar";
import { MEMORIA_BUSCA, MEMORIA_RECUERDA, cercano } from "@/lib/configuracion-resumen";
import { igualProfundo } from "@/lib/configuracion-secciones";
import { cn } from "@/lib/utils";
import { useAction } from "@/lib/use-action";
import { t } from "@/lib/i18n";

type MemorySettings = { short_term_turns: number; rag_top_k: number; rag_min_score: number };

/**
 * Memoria del agente: turnos de contexto y búsqueda de conocimiento (RAG). Se elige en palabras («Cuánto
 * recuerda: Normal») y los números exactos quedan en «Avanzado» (CFG-03).
 */
export function MemoryForm({
  memory,
  catalogo = null,
  puedeEditar = true,
  onGuardado,
}: {
  memory: MemorySettings;
  catalogo?: CatalogoConfig | null;
  puedeEditar?: boolean;
  /** Tras guardar bien: el cajón se cierra. */
  onGuardado?: () => void;
}) {
  const indice = useMemo(() => indexarCatalogo(catalogo), [catalogo]);
  const ayuda = (clave: string, respaldo: string) => ayudaDelCatalogo(indice, clave, respaldo);
  const [values, setValues] = useState(memory);
  const [guardado, setGuardado] = useState(memory);
  const { run, pending } = useAction();
  useAvisarCambios("memoria", !igualProfundo(values, guardado));
  // Con 0 resultados de recall no se busca nada: la similitud mínima no tiene a qué aplicarse.
  const sinRecall = values.rag_top_k === 0;
  const [avanzado, setAvanzado] = useState(false);
  const recuerda = cercano(MEMORIA_RECUERDA, values.short_term_turns, (o) => o.turnos);
  const busca = cercano(MEMORIA_BUSCA, values.rag_top_k, (o) => o.fichas);
  // Si el número exacto no es el de una opción, la opción se ve marcada igual pero el número manda.
  const exactoRecuerda = recuerda.turnos === values.short_term_turns;
  const exactoBusca = busca.fichas === values.rag_top_k;

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const ok = await run(async () => {
      const res = await fetch("/api/settings/memory", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) return { ok: false, status: res.status, error: json.error ?? t("Couldn't save the memory.") };
      setGuardado(values);
      return { ok: true, success: t("Memory saved.") };
    });
    if (ok) onGuardado?.();
  }

  return (
    <Card>
      <CardContent className="pt-5">
        <form onSubmit={onSubmit} className="flex flex-col gap-5">
          <ControlesEditables puedeEditar={puedeEditar} className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <span className="text-sh-label font-medium text-body">{t("How much of the conversation it remembers")}</span>
            <SegmentedControl
              label={t("How much of the conversation it remembers")}
              options={MEMORIA_RECUERDA.map((o) => ({ value: o.value, label: o.label }))}
              value={exactoRecuerda ? recuerda.value : ""}
              onChange={(v) => setValues((previo) => ({ ...previo, short_term_turns: Number(v) }))}
              className="self-start"
            />
            <p className="text-xs text-text-soft">
              {exactoRecuerda ? t("The last {short_term_turns} messages. More memory means better understanding, but each reply costs a bit more.", { short_term_turns: values.short_term_turns }) : t("The last {short_term_turns} messages (set manually in “Advanced”). More memory means better understanding, but each reply costs a bit more.", { short_term_turns: values.short_term_turns })}
            </p>
          </div>
          <div className="flex flex-col gap-2">
            <span className="text-sh-label font-medium text-body">{t("How much it searches in what you taught it")}</span>
            <SegmentedControl
              label={t("How much it searches in what you taught it")}
              options={MEMORIA_BUSCA.map((o) => ({ value: o.value, label: o.label }))}
              value={exactoBusca ? busca.value : ""}
              onChange={(v) => setValues((previo) => ({ ...previo, rag_top_k: Number(v) }))}
              className="self-start"
            />
            <p className="text-xs text-text-soft">{t("Entries about your business and past conversations it checks before replying.")}</p>
          </div>

          <button
            type="button"
            aria-expanded={avanzado}
            aria-controls="memoria-avanzado"
            onClick={() => setAvanzado((v) => !v)}
            className="flex items-center justify-between rounded-md border border-dashed border-border px-3 py-2.5 text-left text-sm text-body hover:bg-hover focus-visible:outline-2 focus-visible:outline-focus"
          >
            {t("Advanced: the exact numbers")}
            <ChevronDown aria-hidden className={cn("h-4 w-4 text-text-soft transition-transform duration-150", avanzado && "rotate-180")} />
          </button>
          {avanzado && (
          <div id="memoria-avanzado" className="flex flex-col gap-5">
          <Field
            label={t("Messages it remembers")}
            htmlFor="short_term_turns"
            help={ayuda("short_term_turns", t("How many recent messages the agent sees. 1–200."))}
          >
            <InputNumero
              id="short_term_turns"
              min={1}
              max={200}
              value={values.short_term_turns}
              onValueChange={(n) => setValues((previo) => ({ ...previo, short_term_turns: n }))}
            />
          </Field>

          <div className="grid gap-4 md:grid-cols-2">
            <Field
              label={t("Entries it searches for")}
              htmlFor="rag_top_k"
              help={ayuda("rag_top_k", t("How many snippets from your knowledge and past conversations are passed to the assistant in each reply. 0 = it searches nothing; 1 to 20."))}
            >
              <InputNumero
                id="rag_top_k"
                min={0}
                max={20}
                value={values.rag_top_k}
                onValueChange={(n) => setValues((previo) => ({ ...previo, rag_top_k: n }))}
              />
            </Field>
            <Field
              label={t("Minimum similarity to use an entry (0 to 1)")}
              htmlFor="rag_min_score"
              help={
                sinRecall
                  ? t("Doesn't apply while the knowledge to search is 0: raise that value to use it.")
                  : ayuda("rag_min_score", t("How similar a snippet must be to the question to be used. Closer to 1, only closely related content gets in; closer to 0, almost everything does."))
              }
            >
              <InputNumero
                id="rag_min_score"
                decimal
                step={0.05}
                min={0}
                max={1}
                disabled={sinRecall}
                value={values.rag_min_score}
                onValueChange={(n) => setValues((previo) => ({ ...previo, rag_min_score: n }))}
              />
            </Field>
          </div>
          </div>
          )}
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
