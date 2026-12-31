"use client";

import { useCallback, useEffect, useState } from "react";
import * as RadioPrimitive from "@radix-ui/react-radio-group";

import { AvisoLimiteDePlan } from "@/components/domain/aviso-limite-de-plan";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { FormFeedback } from "@/components/ui/form-feedback";
import { Skeleton } from "@/components/ui/skeleton";
import type { PruebasCorrida, PruebasEstimado } from "@/lib/api/types";
import { creditos } from "@/lib/consumo";
import { formatNumber, formatUsd } from "@/lib/format";
import {
  creditosQueFaltan,
  estimadoDeK,
  opcionesDeK,
  repeticionesEnPalabras,
  vecesEnPalabras,
} from "@/lib/pruebas-del-agente";
import { cn } from "@/lib/utils";
import { useAction } from "@/lib/use-action";

import { llamar, rutaDePruebas } from "./llamar";
import { t } from "@/lib/i18n";

/** Qué se va a correr: los escenarios elegidos o, tras un informe, solo las que fallaron. */
export type QueProbar =
  | { tipo: "escenarios"; caseIds: string[] }
  | { tipo: "fallidas"; runId: string; cuantas: number };

/**
 * Diálogo «Probar» (HU-AOS-102/105): el dueño elige cuántas veces se repite cada escenario (de 1 al tope de su
 * negocio), ve lo que cuesta cada opción, cuánto sale de su cuota gratis y su saldo después, y la corrida solo
 * arranca al confirmar. Cambiar k no llama al servidor: el estimado trae el costo de todos los k.
 */
export function ProbarDialog({
  agenteId,
  que,
  open,
  onOpenChange,
  verCosto,
  puedeComprar,
  onLanzada,
}: {
  agenteId: string;
  que: QueProbar;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Solo el master: el costo real en dólares de cada k. */
  verCosto: boolean;
  puedeComprar: boolean;
  onLanzada: (corrida: PruebasCorrida) => void;
}) {
  const { run, pending } = useAction();
  const [estimado, setEstimado] = useState<PruebasEstimado | null>(null);
  const [k, setK] = useState(1);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | undefined>();
  const [aviso, setAviso] = useState<string | undefined>();

  const esFallidas = que.tipo === "fallidas";
  const llave =
    que.tipo === "escenarios" ? que.caseIds.join(",") : `fallidas:${que.runId}`;

  const pedir = useCallback(
    () =>
      que.tipo === "escenarios"
        ? llamar<PruebasEstimado>(
            rutaDePruebas(agenteId, "/estimate"),
            "POST",
            { case_ids: que.caseIds },
          )
        : llamar<PruebasEstimado>(
            rutaDePruebas(
              agenteId,
              `/runs/${que.runId}/retest/estimate`,
            ),
            "POST",
          ),
    // `llave` resume a `que`: el estimado se pide otra vez solo cuando cambia lo que se va a probar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [agenteId, llave],
  );

  const aplicarEstimado = useCallback(
    (res: Awaited<ReturnType<typeof pedir>>, conservarK?: number) => {
      setCargando(false);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setError(undefined);
      setEstimado(res.data);
      const opciones = opcionesDeK(res.data);
      const quiere = conservarK ?? res.data.k_por_defecto;
      setK(opciones.includes(quiere) ? quiere : (opciones[0] ?? 1));
    },
    [],
  );

  /** Pedirlo de nuevo (reintentar, o el costo cambió): el estimado de antes se queda a la vista mientras llega. */
  const recargar = useCallback(
    (conservarK?: number) => {
      setCargando(true);
      void pedir().then((res) => aplicarEstimado(res, conservarK));
    },
    [pedir, aplicarEstimado],
  );

  useEffect(() => {
    if (!open) return;
    let vigente = true;
    void pedir().then((res) => vigente && aplicarEstimado(res));
    return () => {
      vigente = false;
    };
  }, [open, pedir, aplicarEstimado]);

  const fila = estimadoDeK(estimado, k);
  const faltan = creditosQueFaltan(estimado, k);
  const sinSaldo = Boolean(fila && !fila.alcanza);
  const opciones = opcionesDeK(estimado);

  async function confirmar() {
    if (!fila) return;
    setError(undefined);
    setAviso(undefined);
    let lanzada: PruebasCorrida | null = null;
    const ok = await run(async () => {
      const cuerpo = { k: fila.k, confirmo_creditos: fila.estimado };
      const res =
        que.tipo === "escenarios"
          ? await llamar<PruebasCorrida>(
              rutaDePruebas(agenteId, "/runs"),
              "POST",
              { case_ids: que.caseIds, ...cuerpo },
            )
          : await llamar<PruebasCorrida>(
              rutaDePruebas(agenteId, `/runs/${que.runId}/retest`),
              "POST",
              cuerpo,
            );
      if (res.ok) {
        lanzada = res.data;
        return { ok: true, success: t("The run is queued.") };
      }
      if (res.code === "estimado_cambio") {
        // El costo cambió mientras mirabas: se muestra el nuevo y se pide confirmar otra vez.
        setAviso(
          t("The cost changed while you were looking. Review the new estimate and confirm again."),
        );
        recargar(fila.k);
        return {
          ok: false,
          status: res.status,
          error: t("The cost changed: review the new estimate."),
          code: res.code,
        };
      }
      if (res.code === "plan_limit_creditos") {
        setError(t("You don't have enough credits for this run."));
        recargar(fila.k);
        return {
          ok: false,
          status: res.status,
          error: t("You don't have enough credits for this run."),
          code: res.code,
        };
      }
      setError(res.error);
      return {
        ok: false,
        status: res.status,
        error: res.error,
        code: res.code,
      };
    });
    if (ok && lanzada) {
      onOpenChange(false);
      onLanzada(lanzada);
    }
  }

  const titulo = esFallidas
    ? (que.cuantas === 1 ? t("Retest the one that failed") : t("Retest the {number} that failed", { number: formatNumber(que.cuantas) }))
    : (que.tipo === "escenarios" && que.caseIds.length === 1 ? t("Test 1 scenario") : t("Test {number} scenarios", { number: formatNumber(que.tipo === "escenarios" ? que.caseIds.length : 0) }));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title={titulo}
        description={
          esFallidas
            ? t("Only the failed ones are repeated, against the current draft, with your fixes applied.")
            : t("Each scenario is repeated several times to check that the agent always replies well, not just once.")
        }
        className="max-h-[90vh] max-w-2xl overflow-y-auto"
      >
        {cargando && !estimado ? (
          <div
            className="flex flex-col gap-3"
            aria-busy="true"
            aria-label={t("Calculating the cost")}
          >
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-28 w-full" />
          </div>
        ) : !estimado || !fila ? (
          <div className="flex flex-col gap-4">
            <FormFeedback error={error ?? t("We couldn't calculate the cost.")} />
            <div className="flex justify-end">
              <Button variant="outline" onClick={() => recargar()}>
                {t("Try again")}
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-5">
            <div className="flex flex-col gap-2">
              <p
                id="pruebas-k-etiqueta"
                className="text-sh-label text-headline"
              >
                {t("Repetitions per scenario")}
              </p>
              <RadioPrimitive.Root
                aria-labelledby="pruebas-k-etiqueta"
                value={String(k)}
                onValueChange={(v) => setK(Number(v))}
                className="grid grid-cols-2 gap-2 sm:grid-cols-4"
              >
                {opciones.map((valor) => {
                  const opcion = estimadoDeK(estimado, valor);
                  const elegida = valor === k;
                  return (
                    <RadioPrimitive.Item
                      key={valor}
                      value={String(valor)}
                      aria-label={`${vecesEnPalabras(valor)}: ${creditos(opcion?.estimado ?? 0)}`}
                      className={cn(
                        "flex flex-col gap-0.5 rounded-lg border px-3 py-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2",
                        elegida
                          ? "border-focus bg-focus/10"
                          : "border-control-border bg-surface hover:border-border-strong",
                      )}
                    >
                      <span className="text-sm text-body">
                        {vecesEnPalabras(valor)}
                      </span>
                      <span className="font-display text-xl font-semibold tabular-nums text-headline">
                        {formatNumber(opcion?.estimado ?? 0)}
                      </span>
                      <span className="text-xs text-text-soft">
                        {valor === estimado.k_por_defecto ? t("credits · Recommended") : t("credits")}
                      </span>
                    </RadioPrimitive.Item>
                  );
                })}
              </RadioPrimitive.Root>
              <p className="text-xs text-text-soft">
                {t("With 1 repetition you quickly see what fails. More repetitions catch failures that only happen sometimes. Your current limit is {number}.", { number: formatNumber(estimado.k_maximo) })}
              </p>
            </div>

            <dl
              className="flex flex-col gap-2 rounded-lg border border-border-soft bg-bg-deep p-4 text-sm"
              aria-live="polite"
            >
              <div className="flex justify-between gap-4">
                <dt className="text-body">{t("Run estimate")}</dt>
                <dd className="tabular-nums text-headline">
                  {creditos(fila.estimado)}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-body">
                  {t("Covered by your free test quota")}
                </dt>
                <dd className="tabular-nums text-status-success-fg">
                  − {formatNumber(fila.de_la_cuota)}
                </dd>
              </div>
              <div className="flex justify-between gap-4 border-t border-border-soft pt-2 font-semibold text-headline">
                <dt>{t("Will be deducted from your balance")}</dt>
                <dd className="tabular-nums">{creditos(fila.del_saldo)}</dd>
              </div>
              <div className="flex justify-between gap-4 text-xs text-text-soft">
                <dt>
                  {estimado.saldo === null
                    ? t("Your plan doesn't meter credits")
                    : t("Balance today {creditos}", { creditos: creditos(estimado.saldo) })}
                </dt>
                <dd className="tabular-nums">
                  {fila.saldo_despues === null || sinSaldo
                    ? ""
                    : t("{number} would be left", { number: formatNumber(fila.saldo_despues) })}
                </dd>
              </div>
              <div className="text-xs text-text-soft">
                {t("You have {creditos} of free testing left this cycle. They're shared with the agent's test chat.", { creditos: creditos(estimado.cuota_gratis_restante) })}
              </div>
            </dl>

            <p className="text-xs text-text-soft">
              {t("The estimate is a maximum: if the run reaches 1.5 times this value, it stops and you're only charged for what was used.")}
            </p>

            {verCosto && fila.costo_usd != null && (
              <div className="flex flex-col gap-1 rounded-lg border border-focus/40 bg-surface p-4">
                <p className="text-xs font-medium uppercase tracking-wide text-link">
                  {t("Only the master sees this")}
                </p>
                <p className="text-sm text-body">
                  {t("Actual AI cost to the platform with {repeticionesEnPalabras}", { repeticionesEnPalabras: repeticionesEnPalabras(fila.k) })}
                </p>
                <p className="font-display text-2xl font-semibold tabular-nums text-headline">
                  {formatUsd(fila.costo_usd, 2)}
                </p>
                <p className="text-xs text-text-soft">
                  {t("At current model rates, before the free quota. The repetition cap for this business is {number}.", { number: formatNumber(estimado.k_maximo) })}
                </p>
              </div>
            )}

            {sinSaldo && (
              <AvisoLimiteDePlan
                mensaje={
                  faltan > 0
                    ? t("You're short {creditos}. Buy credits or lower the repetitions.", { creditos: creditos(faltan) })
                    : t("Your balance isn't enough for this run. Buy credits or lower the repetitions.")
                }
                accion={
                  puedeComprar
                    ? { href: "/plan", label: t("Buy credits") }
                    : null
                }
              />
            )}
            {aviso && (
              <p
                role="status"
                className="rounded-md bg-status-info-bg px-3 py-2 text-sm text-status-info-fg"
              >
                {aviso}
              </p>
            )}
            <FormFeedback error={error} />

            <div className="flex flex-wrap justify-end gap-3">
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                {t("Cancel")}
              </Button>
              <Button
                onClick={() => void confirmar()}
                loading={pending}
                disabled={sinSaldo || cargando}
              >
                {fila.del_saldo === 0 ? t("Approve and test · free") : t("Approve and test · {creditos}", { creditos: creditos(fila.del_saldo) })}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
