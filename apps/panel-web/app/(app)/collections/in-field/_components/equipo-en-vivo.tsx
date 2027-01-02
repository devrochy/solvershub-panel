"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import { MapaEquipo } from "@/components/domain/cobranza/mapa-equipo";
import { EN_CAMPO_STATUS, StatusBadge } from "@/components/domain/status-badge";
import { EmptyState } from "@/components/ui/empty-state";
import {
  INTERVALO_EN_CAMPO_MS,
  enElMapa,
  haceCuanto,
  ordenarEquipo,
  resumenDelEquipo,
  type GestorEnCampo,
} from "@/lib/cobranza/en-campo";
import { usePolling } from "@/lib/conversaciones/en-vivo";
import { formatDateTime } from "@/lib/format";
import { t } from "@/lib/i18n";

/** Mapa y lista del equipo en campo; se actualiza cada 30 s con la pestaña visible (HU-COB-11). */
export function EquipoEnVivo({ inicial, zona }: { inicial: GestorEnCampo[]; zona: string }) {
  const [equipo, setEquipo] = useState(inicial);
  const [ahora, setAhora] = useState(() => new Date());
  const [fallo, setFallo] = useState(false);

  const consultar = useCallback(async (senal: AbortSignal) => {
    const res = await fetch("/api/pack/cobranza/collectors/live", { signal: senal, cache: "no-store" });
    if (!res.ok) {
      setFallo(true);
      return;
    }
    setEquipo((await res.json()) as GestorEnCampo[]);
    setAhora(new Date());
    setFallo(false);
  }, []);
  usePolling(consultar, INTERVALO_EN_CAMPO_MS);

  // «hace N min» avanza aunque la consulta tarde o falle.
  useEffect(() => {
    const reloj = window.setInterval(() => setAhora(new Date()), 60_000);
    return () => window.clearInterval(reloj);
  }, []);

  const ordenados = useMemo(() => ordenarEquipo(equipo), [equipo]);
  const enMapa = useMemo(() => enElMapa(equipo), [equipo]);

  if (equipo.length === 0) {
    return (
      <EmptyState
        title={t("No active collectors||no-hay")}
        description={t("Once you register collectors and they start their workday in the app, they appear here.")}
      />
    );
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="flex flex-col gap-2">
        <MapaEquipo gestores={enMapa} />
        {enMapa.length === 0 && (
          <p className="text-sm text-text-soft">
            {t("No one has an open workday right now. A collector appears when they start tracking in the app.")}
          </p>
        )}
      </div>
      <section aria-labelledby="equipo" className="flex flex-col gap-3">
        <div className="flex flex-col gap-0.5">
          <h2 id="equipo" className="font-display text-sh-block text-headline">
            {t("Team")}
          </h2>
          <p className="text-sm text-body" aria-live="polite">
            {resumenDelEquipo(equipo)}
          </p>
          {fallo && <p className="text-sm text-status-warning-fg">{t("Couldn't update. Retrying in 30 seconds.")}</p>}
        </div>
        <ul className="flex flex-col divide-y divide-border-soft rounded-md border border-border-soft">
          {ordenados.map((g) => (
            <li key={g.gestor_id} className="flex flex-col gap-1 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-headline">{g.nombre}</span>
                <StatusBadge value={g.estado} map={EN_CAMPO_STATUS} />
              </div>
              {g.estado !== "sin_jornada" && (
                <p className="text-sm text-body">
                  {g.cartera_nombre ?? t("Portfolio")} · {haceCuanto(g.reportado_en, ahora)}
                </p>
              )}
              {g.estado === "sin_senal" && g.reportado_en && (
                <p className="text-xs text-text-soft">{t("Last report: {dateTime}", { dateTime: formatDateTime(g.reportado_en, zona) })}</p>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
