"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertCircle, Check, ChevronDown, PlayCircle, Send } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import type { QaCatalogo, QaEjecucion, QaProgreso } from "@/lib/api/types";
import { ZONA_POR_DEFECTO } from "@/lib/fechas";
import { fechaDeCatalogo, fechaEnPalabras, porcentaje, segmentosDeProgreso } from "@/lib/qa/estados";
import { cn } from "@/lib/utils";
import { localeTag, t, tr } from "@/lib/i18n";

export type EstadoGuardado = { estado: "idle" | "guardando" | "ok" | "error"; en?: Date };

function Leyenda({ progreso }: { progreso: QaProgreso }) {
  const segmentos = segmentosDeProgreso(progreso);
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-body">
      {segmentos.map((s) => (
        <li key={s.clave} className="inline-flex items-center gap-1.5">
          <span aria-hidden className={`h-2 w-2 rounded-full ${PUNTO[s.tono]}`} />
          {s.label} <span className="tabular-nums text-headline">{s.valor}</span>
        </li>
      ))}
      <li className="inline-flex items-center gap-1.5">
        <span aria-hidden className="h-2 w-2 rounded-full bg-hover ring-1 ring-border-strong" />
        {tr("Not run <0>{sin_correr}</0>", { sin_correr: progreso.sin_correr }, [(dentro) => <span className="tabular-nums text-headline">{dentro}</span>])}
      </li>
    </ul>
  );
}

const PUNTO = {
  success: "bg-status-success-fg",
  danger: "bg-status-danger-fg",
  warning: "bg-status-warning-fg",
  info: "bg-status-info-fg",
  neutral: "bg-text-soft",
} as const;

function barra(progreso: QaProgreso) {
  return segmentosDeProgreso(progreso).map((s) => ({ key: s.clave, value: s.valor, label: s.label, tone: s.tono }));
}

function Guardado({ guardado }: { guardado: EstadoGuardado }) {
  if (guardado.estado === "guardando") {
    return (
      // Sin animación (PRU-14): el texto dice lo que pasa.
      <span className="text-xs text-body" role="status">
        {t("Saving…")}
      </span>
    );
  }
  if (guardado.estado === "ok") {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs text-body" role="status">
        <Check aria-hidden className="h-3.5 w-3.5 text-status-success-fg" /> {t("Saved {toLocaleTimeString}", { toLocaleTimeString: guardado.en?.toLocaleTimeString(localeTag(), {
          hour: "2-digit",
          minute: "2-digit",
          timeZone: ZONA_POR_DEFECTO,
        }) })}
      </span>
    );
  }
  if (guardado.estado === "error") {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs text-status-danger-fg" role="alert">
        <AlertCircle aria-hidden className="h-3.5 w-3.5" /> {t("The last change wasn't saved")}
      </span>
    );
  }
  return null;
}

/**
 * Cabecera de Ejecutar (HU-QA-03): ciclo y catálogo, mi avance (barra por estado) y el del
 * ciclo, el estado del guardado y la acción principal (empezar o enviar el informe).
 */
export function CabeceraDeAvance({
  catalogo,
  run,
  guardado,
  empezando,
  onEmpezar,
  onEnviar,
}: {
  catalogo: QaCatalogo;
  run: QaEjecucion | null;
  guardado: EstadoGuardado;
  empezando: boolean;
  onEmpezar: () => void;
  onEnviar: () => void;
}) {
  const [detalle, setDetalle] = useState(false);
  const ciclo = catalogo.ciclo;
  const mio = run?.progreso;
  const delCiclo = catalogo.progreso;
  return (
    <Card>
      <CardContent className="flex flex-col gap-5 pt-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h2 className="font-display text-sh-block text-headline">{ciclo?.nombre}</h2>
            <p className="text-xs text-text-soft">
              {t("Catalog from {fechaDeCatalogo} · cycle opened on {fechaEnPalabras}", { fechaDeCatalogo: fechaDeCatalogo(catalogo.catalogo?.fecha), fechaEnPalabras: fechaEnPalabras(ciclo?.abierto_en) })}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Guardado guardado={guardado} />
            {!run && (
              <Button variant="accent" onClick={onEmpezar} loading={empezando}>
                <PlayCircle aria-hidden className="h-4 w-4" />
                {t("Start testing")}
              </Button>
            )}
            {run?.editable && (
              <Button variant="accent" onClick={onEnviar}>
                <Send aria-hidden className="h-4 w-4" />
                {t("Send report||enviar-informe")}
              </Button>
            )}
            {run && run.estado === "enviada" && (
              <>
                <Badge variant="success">{t("Report sent on {fechaEnPalabras}", { fechaEnPalabras: fechaEnPalabras(run.enviada_en) })}</Badge>
                <Link href={`/testing/reports/${run.id}`} className="text-sm text-link underline-offset-2 hover:underline">
                  {t("View my report")}
                </Link>
              </>
            )}
          </div>
        </div>

        {/* PRU-13: en el celular, el avance en una línea; el detalle se abre aparte. */}
        <button
          type="button"
          aria-expanded={detalle}
          onClick={() => setDetalle((v) => !v)}
          className="flex items-center justify-between gap-3 text-left text-sm text-body sm:hidden"
        >
          <span>
            {mio ? (
              <>
                {mio.falla > 0 ? tr("<0>{terminadas} of {total}</0> finished · {falla} failed", { terminadas: mio.terminadas, total: mio.total, falla: mio.falla }, [(dentro) => <span className="font-medium text-headline">{dentro}</span>]) : tr("<0>{terminadas} of {total}</0> finished", { terminadas: mio.terminadas, total: mio.total }, [(dentro) => <span className="font-medium text-headline">{dentro}</span>])}
              </>
            ) : (
              t("You haven't started yet")
            )}
          </span>
          <span className="inline-flex items-center gap-1 text-link">
            {detalle ? t("Hide") : t("View details||detalle")}
            <ChevronDown aria-hidden className={cn("h-4 w-4 transition-transform duration-150", detalle && "rotate-180")} />
          </span>
        </button>
        <div className={cn("grid gap-5 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]", !detalle && "max-sm:hidden")}>
          <section aria-label={t("My progress")} className="flex flex-col gap-2">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-sh-label text-headline">{t("My progress")}</span>
              {mio ? (
                <span className="text-sm tabular-nums text-body">
                  {tr("<0>{terminadas}</0> of {total} · {porcentaje}%", { terminadas: mio.terminadas, total: mio.total, porcentaje: porcentaje(mio.terminadas, mio.total) }, [(dentro) => <span className="font-display text-sh-block text-headline">{dentro}</span>])}
                </span>
              ) : (
                <span className="text-xs text-text-soft">{t("You haven't started yet")}</span>
              )}
            </div>
            <Progress
              label={t("My progress")}
              value={mio?.terminadas ?? 0}
              max={mio?.total || delCiclo.total || 1}
              segments={mio ? barra(mio) : []}
              valueText={mio ? t("{terminadas} of {total} tests finished", { terminadas: mio.terminadas, total: mio.total }) : t("Not started")}
            />
            {mio && <Leyenda progreso={mio} />}
          </section>
          <section aria-label={t("Cycle progress")} className="flex flex-col gap-2">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-sh-label text-headline">{t("Cycle, all testers")}</span>
              <span className="text-sm tabular-nums text-body">{porcentaje(delCiclo.terminadas, delCiclo.total)} %</span>
            </div>
            <Progress
              size="sm"
              label={t("Cycle progress")}
              value={delCiclo.terminadas}
              max={delCiclo.total || 1}
              segments={barra(delCiclo)}
              valueText={t("{terminadas} of {total} tests finished in the cycle", { terminadas: delCiclo.terminadas, total: delCiclo.total })}
            />
            <p className="text-xs text-text-soft">
              {delCiclo.falla > 0 ? delCiclo.bloqueada > 0 ? t("{falla} failed · {bloqueada} blocked · {sin_correr} not run", { falla: delCiclo.falla, bloqueada: delCiclo.bloqueada, sin_correr: delCiclo.sin_correr }) : t("{falla} failed · {sin_correr} not run", { falla: delCiclo.falla, sin_correr: delCiclo.sin_correr }) : delCiclo.bloqueada > 0 ? t("{bloqueada} blocked · {sin_correr} not run", { bloqueada: delCiclo.bloqueada, sin_correr: delCiclo.sin_correr }) : t("{sin_correr} not run", { sin_correr: delCiclo.sin_correr })}
            </p>
          </section>
        </div>
        {run && !run.editable && run.estado !== "enviada" && (
          <p role="status" className="text-sm text-body">
            {t("This cycle is closed: your run is now read-only.")}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
