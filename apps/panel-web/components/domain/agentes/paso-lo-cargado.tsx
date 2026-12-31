"use client";

import { useEffect, useState } from "react";

import type { RegistroDePrueba, RegistrosDePrueba } from "@/lib/api/types";
import { leerJson, sugerenciasDePrueba } from "@/lib/carga-de-datos";
import { quoted, localized, t } from "@/lib/i18n";

/** Nombre legible de cada tipo de registro de los packs. */
const TIPO: Record<string, string> = localized(() => ({
  producto: t("Product"),
  categoria: t("Category"),
  tipo: t("Appointment type"),
  cita: t("Appointment"),
  cartera: t("Portfolio"),
  cliente: t("Customer"),
  prestamo: t("Loan"),
  plan: "Plan",
  suscripcion: t("Subscription"),
}));

/**
 * Paso «Lo que quedó cargado» (SPEC-45, HU-QA-16): la lista de lo generado o importado, para tenerla a mano
 * al probar el agente, y frases sugeridas armadas con esos nombres. En test la lista sale de la API de
 * registros; en producción (donde esa API no existe) de lo que se acaba de importar.
 */
export function PasoLoCargado({
  agenteId,
  locales,
  resumen,
  onRegistros,
}: {
  agenteId: string;
  locales: RegistroDePrueba[];
  resumen: string | null;
  /** Avisa qué se muestra (p. ej. para sugerir frases al probar en la bienvenida). */
  onRegistros?: (registros: RegistroDePrueba[]) => void;
}) {
  const [registros, setRegistros] = useState<RegistroDePrueba[] | null>(null);
  const [total, setTotal] = useState(0);

  useEffect(() => {
    let vivo = true;
    void leerJson<RegistrosDePrueba>(`/api/agents/${agenteId}/test-data/records`).then((r) => {
      if (!vivo) return;
      const lista = r.ok && r.data.registros.length > 0 ? r.data.registros : locales;
      setRegistros(lista);
      setTotal(r.ok && r.data.registros.length > 0 ? r.data.total : locales.length);
      onRegistros?.(lista);
    });
    return () => {
      vivo = false;
    };
    // `onRegistros` es un aviso: no vuelve a pedir la lista si cambia la función.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agenteId, locales]);

  if (registros === null) return <p className="text-sm text-text-soft">{t("Looking for what was loaded…")}</p>;

  const frases = sugerenciasDePrueba(registros);

  return (
    <div className="flex flex-col gap-4">
      {resumen && <p className="text-sm text-body">{resumen}</p>}
      {registros.length === 0 ? (
        <p className="text-sm text-body">
          {t("You haven't loaded any data yet. You can publish anyway and load it later from the agent's page.")}
        </p>
      ) : (
        <>
          <ul aria-label={t("What was loaded")} className="flex max-h-80 flex-col divide-y divide-border-soft overflow-y-auto rounded-md border border-border-soft">
            {registros.map((r, i) => (
              <li key={`${r.tipo}-${r.nombre}-${i}`} className="flex flex-wrap items-baseline gap-x-2 px-3 py-2 text-sm">
                <span className="text-xs text-text-soft">{TIPO[r.tipo] ?? r.tipo}</span>
                <span className="text-headline">{r.nombre}</span>
                {r.detalle && <span className="text-text-soft">· {r.detalle}</span>}
              </li>
            ))}
          </ul>
          {total > registros.length && (
            <p className="text-xs text-text-soft">
              {t("Showing {length} of {total}.", { length: registros.length, total })}
            </p>
          )}
        </>
      )}
      {frases.length > 0 && (
        <div className="flex flex-col gap-1">
          <p className="text-sm font-medium text-headline">{t("To test it, ask it for example:")}</p>
          <ul className="list-disc pl-5 text-sm text-body">
            {frases.map((f) => (
              <li key={f}>{quoted(f)}</li>
            ))}
          </ul>
        </div>
      )}
      <p className="text-sm text-body">
        {t("When you publish it, you choose which connection it serves on. Then you test it from its page with “Test”; customers don't see it until you activate it.")}
      </p>
    </div>
  );
}
