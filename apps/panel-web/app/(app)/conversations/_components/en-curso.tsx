"use client";

import { useEffect, useState } from "react";
import { ListChecks } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import type { InProgress, InProgressTask } from "@/lib/api/types";
import { nombreDeEtapa, nombreDeProcedimiento } from "@/lib/agentes";
import { estadoDeTarea, humanizar, textoDeFalta, textoSinFaltas, valorDeDato } from "@/lib/turno";
import { t as texto } from "@/lib/i18n";

/**
 * «En curso» (HU-AOS-28): al tomar una conversación escalada, qué trámite iba, en qué etapa, qué datos
 * ya dio el cliente, qué falta y la última acción, para seguir sin leer todo el historial. Se vuelve a
 * leer cuando cambia el estado de la escalación (tomarla la anota en las tareas).
 */
export function EnCurso({ conversationId, estadoEscalacion }: { conversationId: string; estadoEscalacion: string }) {
  const [datos, setDatos] = useState<{ conversacion: string; valor: InProgress | null; error: boolean } | null>(null);

  useEffect(() => {
    let vigente = true;
    fetch(`/api/conversations/${conversationId}/in-progress`)
      .then(async (res) => {
        const json = (await res.json().catch(() => null)) as InProgress | null;
        if (vigente) setDatos({ conversacion: conversationId, valor: res.ok ? json : null, error: !res.ok });
      })
      .catch(() => vigente && setDatos({ conversacion: conversationId, valor: null, error: true }));
    return () => {
      vigente = false;
    };
  }, [conversationId, estadoEscalacion]);

  // Mientras se relee por un cambio de estado se sigue mostrando lo anterior: desmontar la tarjeta la plegaba (A-06).
  const actual = datos?.conversacion === conversationId ? datos : null;
  if (!actual) {
    return (
      <div className="flex flex-col gap-2" role="status" aria-busy="true" aria-label={texto("Loading what's in progress")}>
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-12 w-full" />
      </div>
    );
  }
  // Sin permiso o sin datos: la tarjeta no estorba (el ticket ya dice por qué se escaló).
  if (actual.error || !actual.valor || actual.valor.tasks.length === 0) return null;

  return (
    // Plegable y cerrado: deja lugar al hilo hasta que la persona quiera el detalle.
    <details className="group rounded-lg border border-border-soft bg-surface px-4 py-3">
      <summary
        className="flex cursor-pointer list-none items-center gap-2 text-sm font-semibold text-headline [&::-webkit-details-marker]:hidden focus-visible:outline-2"
      >
        <ListChecks aria-hidden className="h-4 w-4 text-text-soft" />
        {texto("In progress")}
        <span className="font-normal text-text-soft">
          {actual.valor.tasks.length === 1 ? `· ${texto("1 task")}` : `· ${texto("{length} tasks", { length: actual.valor.tasks.length })}`}
        </span>
      </summary>
      <ul className="mt-3 flex flex-col gap-3">
        {actual.valor.tasks.map((t) => (
          <li key={t.task_id}>
            <Tarea t={t} />
          </li>
        ))}
      </ul>
    </details>
  );
}

function Tarea({ t }: { t: InProgressTask }) {
  return (
    <article className="flex flex-col gap-2 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium text-headline">{t.title ?? nombreDeProcedimiento(t.procedure_id)}</span>
        <Badge variant={t.status === "escalated" ? "warning" : t.in_focus ? "info" : "neutral"}>{estadoDeTarea(t)}</Badge>
        <span className="text-xs text-text-soft">{texto("Stage: {humanizar}", { humanizar: nombreDeEtapa(t.stage).toLowerCase() })}</span>
      </div>

      {t.missing.length > 0 ? (
        <ul className="list-disc pl-5 text-body" aria-label={texto("What's missing")}>
          {t.missing.map((m) => (
            <li key={`${m.kind}-${m.name}`}>{textoDeFalta(m)}</li>
          ))}
        </ul>
      ) : (
        <p className="text-text-soft">{textoSinFaltas(t)}</p>
      )}

      {t.data.length > 0 && (
        <details className="text-xs">
          <summary className="cursor-pointer text-link">{texto("Details the customer already gave ({length})", { length: t.data.length })}</summary>
          <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
            {t.data.map((d) => (
              <div key={d.name} className="contents">
                <dt className="text-text-soft">{d.label}</dt>
                <dd className="break-words text-body">
                  {d.confirmed ? texto("{valorDeDato} · confirmed", { valorDeDato: valorDeDato(d.value) }) : valorDeDato(d.value)}
                </dd>
              </div>
            ))}
          </dl>
        </details>
      )}

      {t.last_action && (
        <p className="text-xs text-text-soft">
          {t.last_action.ok ? texto("Last action: {humanizar} — went well", { humanizar: humanizar(t.last_action.action) }) : texto("Last action: {humanizar} — failed{value}", { humanizar: humanizar(t.last_action.action), value: t.last_action.reason_code ? ` (${humanizar(t.last_action.reason_code)})` : "" })}
        </p>
      )}
    </article>
  );
}
