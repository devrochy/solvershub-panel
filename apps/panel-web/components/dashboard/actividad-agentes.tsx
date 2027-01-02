"use client";

import { useMemo, useState } from "react";
import Link from "next/link";

import {
  CLAVE_OTROS,
  LineChart,
  clasesDeSerie,
  type ChartDatum,
  type ChartSeries,
} from "@/components/dataviz";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { SegmentedControl } from "@/components/ui/segmented-control";
import type { AgenteResumen, PuntoActividad, ResumenPorAgente } from "@/lib/api/types";
import { formatUsd } from "@/lib/format";
import { rangoDePeriodo } from "@/lib/resumen/periodos";
import { cn } from "@/lib/utils";
import { localeTag, localizedList, t, tr } from "@/lib/i18n";

type Metrica = "turnos" | "conversaciones" | "costo";

const METRICAS: { id: Metrica; label: string }[] = localizedList(() => [
  { id: "turnos", label: t("Replies") },
  { id: "conversaciones", label: t("Conversations") },
  { id: "costo", label: t("AI cost") },
]);

function valorDe(punto: PuntoActividad | undefined, metrica: Metrica): number | null {
  if (!punto) return null;
  return punto[metrica] ?? null;
}

function serieDe(agente: AgenteResumen): PuntoActividad[] {
  return agente.serie ?? [];
}

function totalDe(agente: AgenteResumen, metrica: Metrica): number {
  return serieDe(agente).reduce((suma, punto) => suma + (valorDe(punto, metrica) ?? 0), 0);
}

/**
 * Evolución diaria de los agentes (ADR-0171, adenda). El período vive en la URL y su selector en
 * el encabezado de la página; la métrica es una decisión de lectura local. La gráfica dibuja a los
 * agentes con actividad: el resto aparece en su tarjeta, con «Sin actividad en el período».
 */
export function ActividadDeAgentes({ datos }: { datos: ResumenPorAgente }) {
  const agentes = useMemo(() => datos.agentes ?? [], [datos.agentes]);
  const verCosto = agentes.some((a) => serieDe(a).some((p) => typeof p.costo === "number"));
  const [metricaElegida, setMetricaElegida] = useState<Metrica>("turnos");
  const metrica: Metrica = metricaElegida === "costo" && !verCosto ? "turnos" : metricaElegida;
  const [ocultas, setOcultas] = useState<ReadonlySet<string>>(new Set());
  // En el celular el gráfico arranca plegado: la evolución es para quien la busca.
  const [verGrafico, setVerGrafico] = useState(false);

  const conActividad = useMemo(
    () =>
      agentes
        .filter((a) => totalDe(a, "turnos") > 0)
        .sort((a, b) => totalDe(b, "turnos") - totalDe(a, "turnos") || a.name.localeCompare(b.name)),
    [agentes],
  );

  const declaradas = useMemo<ChartSeries[]>(() => {
    const top = conActividad.slice(0, 4).map((a) => ({ key: a.ref, label: a.name }));
    if (conActividad.length > 4) top.push({ key: CLAVE_OTROS, label: t("Others") });
    return top;
  }, [conActividad]);

  const datosGrafico = useMemo<ChartDatum[]>(() => {
    const base = conActividad[0] ? serieDe(conActividad[0]) : [];
    const otros = conActividad.slice(4);
    return base.map((punto, i) => {
      const values: Record<string, number | null> = {};
      for (const serie of declaradas) {
        if (serie.key === CLAVE_OTROS) {
          const sumandos = otros
            .map((a) => valorDe(serieDe(a)[i], metrica))
            .filter((v): v is number => v !== null);
          values[serie.key] = sumandos.length ? sumandos.reduce((a, b) => a + b, 0) : null;
          continue;
        }
        const agente = conActividad.find((a) => a.ref === serie.key);
        values[serie.key] = agente ? valorDe(serieDe(agente)[i], metrica) : null;
      }
      return { x: punto.fecha, values };
    });
  }, [conActividad, declaradas, metrica]);

  const visibles = declaradas.map((s) => s.key).filter((k) => !ocultas.has(k));

  function alternarSerie(key: string) {
    setOcultas((prev) => {
      const siguiente = new Set(prev);
      if (siguiente.has(key)) siguiente.delete(key);
      else if (declaradas.length - siguiente.size > 1) siguiente.add(key);
      return siguiente;
    });
  }

  const yFormat =
    metrica === "costo"
      ? (v: number) => formatUsd(v, 2)
      : ("number" as const);
  const etiquetaMetrica = METRICAS.find((m) => m.id === metrica)?.label ?? t("Replies");

  return (
    <section aria-labelledby="actividad-agentes" className="flex flex-col gap-3">
      <Card>
        <CardHeader className="gap-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle as="h2" id="actividad-agentes">{t("Daily trend")}</CardTitle>
            <SegmentedControl
              label={t("Activity metric")}
              className={cn("w-full sm:w-96", !verGrafico && "max-md:hidden")}
              value={metrica}
              onChange={(valor) => setMetricaElegida(valor as Metrica)}
              options={METRICAS.filter((m) => m.id !== "costo" || verCosto).map((m) => ({ value: m.id, label: m.label }))}
            />
          </div>
          <CardDescription>
            {metrica === "costo" ? tr("<0>{rangoDePeriodo}</0> · AI cost per day.", { rangoDePeriodo: rangoDePeriodo(datos.periodo) }, [(dentro) => <span className="font-mono text-xs tabular-nums">{dentro}</span>]) : tr("<0>{rangoDePeriodo}</0> · {etiquetaMetrica} per day.", { rangoDePeriodo: rangoDePeriodo(datos.periodo), etiquetaMetrica }, [(dentro) => <span className="font-mono text-xs tabular-nums">{dentro}</span>])}
          </CardDescription>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-2 self-start md:hidden"
            aria-expanded={verGrafico}
            onClick={() => setVerGrafico((actual) => !actual)}
          >
            {verGrafico ? t("Hide chart") : t("View chart")}
          </Button>
        </CardHeader>
        <CardContent className={cn("flex flex-col gap-3", !verGrafico && "max-md:hidden")}>
          {conActividad.length === 0 ? (
            <EmptyState
              title={t("No activity in this period")}
              description={t("Once your agents handle conversations, you'll see their daily activity here.")}
              action={
                <Link href="/agents" className="text-sm text-link hover:underline">
                  {t("View agents")}
                </Link>
              }
            />
          ) : (
            <>
              {declaradas.length > 1 && (
                <div role="group" aria-label={t("Chart series")} className="flex flex-wrap items-center gap-1.5">
                  {declaradas.map((s) => {
                    const activa = !ocultas.has(s.key);
                    const clases = clasesDeSerie(s.key, declaradas);
                    return (
                      <button
                        key={s.key}
                        type="button"
                        aria-pressed={activa}
                        onClick={() => alternarSerie(s.key)}
                        className={cn(
                          "inline-flex h-7 items-center gap-1.5 rounded-md border px-2 text-xs transition-colors",
                          activa
                            ? "border-border-soft text-body"
                            : "border-transparent text-text-soft line-through",
                        )}
                      >
                        <span aria-hidden className={cn("h-2 w-2 rounded-full", clases.fondo)} />
                        {s.label}
                      </button>
                    );
                  })}
                </div>
              )}
              {conActividad.length > 4 && (
                <p className="text-xs text-text-soft">
                  {t("The 4 agents with the most replies are charted; the rest are added up in “Others” and stay on their card.")}
                </p>
              )}
              <LineChart
                title={t("{etiquetaMetrica} by agent and day", { etiquetaMetrica })}
                series={declaradas}
                data={datosGrafico}
                visibleKeys={visibles}
                xFormat={(x) =>
                  new Date(`${x}T12:00:00Z`).toLocaleDateString(localeTag(), {
                    day: "numeric",
                    month: "short",
                    timeZone: "UTC",
                  })
                }
                xHeader={t("Day")}
                yFormat={yFormat}
                height={220}
                emptyMessage={t("No activity in this period.")}
              />
            </>
          )}
        </CardContent>
      </Card>

    </section>
  );
}
