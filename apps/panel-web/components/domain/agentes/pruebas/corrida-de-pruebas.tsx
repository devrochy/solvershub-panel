"use client";

import { pct as signoPct } from "@/lib/i18n";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm";
import { Progress } from "@/components/ui/progress";
import { SegmentedControl } from "@/components/ui/segmented-control";
import type {
  PruebasArreglo,
  PruebasEscenarioInforme,
  PruebasInforme,
  PruebasIntento,
} from "@/lib/api/types";
import { formatNumber } from "@/lib/format";
import {
  avanceDeEscenario,
  corridaEnCurso,
  cuantosFallaron,
  ESTADO_DE_INTENTO,
  estadoDeCorrida,
  finDeIntento,
  motivoNoAplicable,
  ordenarPorFalla,
  porcentajeDeAvance,
  resultadoDeEscenario,
  rutaEnPalabras,
  TIPO_DE_ARREGLO,
  TITULO_DE_ARREGLO,
  valorDeCambio,
} from "@/lib/pruebas-del-agente";
import { rutaDePersonalizar } from "@/lib/rutas-de-agente";
import { cn } from "@/lib/utils";
import { useAction } from "@/lib/use-action";

import { llamar, rutaDePruebas } from "./llamar";
import { t as texto, tr } from "@/lib/i18n";

/** Cada cuánto se consulta el avance de una corrida viva. */
export const SONDEO_MS = 3000;

function Cifra({
  etiqueta,
  children,
  tono,
}: {
  etiqueta: string;
  children: React.ReactNode;
  tono?: "success" | "danger";
}) {
  return (
    <div className="flex flex-1 flex-col gap-1 rounded-lg border border-border-soft bg-surface px-5 py-4">
      <span className="text-xs font-medium uppercase tracking-wide text-text-soft">
        {etiqueta}
      </span>
      <span
        className={cn(
          "font-display text-3xl font-bold tabular-nums",
          tono === "success" && "text-status-success-fg",
          tono === "danger" && "text-status-danger-fg",
          !tono && "text-headline",
        )}
      >
        {children}
      </span>
    </div>
  );
}

/**
 * La corrida: mientras corre, su avance en vivo (se consulta cada 3 segundos y sigue aunque salgas de la página);
 * al terminar, el informe con la conversación, la razón del juez y el arreglo sugerido de cada falla (HU-AOS-104/105).
 */
export function CorridaDePruebas({
  agenteId,
  nombre,
  inicial,
  puedeEditar,
  onVolver,
  onVolverAProbar,
}: {
  agenteId: string;
  nombre: string;
  inicial: PruebasInforme;
  puedeEditar: boolean;
  onVolver: () => void;
  onVolverAProbar: (corridaId: string, cuantas: number) => void;
}) {
  const router = useRouter();
  const confirm = useConfirm();
  const { run, pending } = useAction({ refresh: false });
  const [informe, setInforme] = useState(inicial);
  const [errorDeSondeo, setErrorDeSondeo] = useState(false);
  const vivaAlEmpezar = useRef(corridaEnCurso(inicial.estado));
  const enCurso = corridaEnCurso(informe.estado);

  const recargar = useCallback(async () => {
    const res = await llamar<PruebasInforme>(
      rutaDePruebas(agenteId, `/runs/${inicial.id}`),
    );
    if (res.ok) {
      setInforme(res.data);
      setErrorDeSondeo(false);
      return res.data;
    }
    setErrorDeSondeo(true);
    return null;
  }, [agenteId, inicial.id]);

  useEffect(() => {
    if (!enCurso) return;
    const t = setInterval(() => void recargar(), SONDEO_MS);
    return () => clearInterval(t);
  }, [enCurso, recargar]);

  // Cuando la corrida termina estando aquí, la lista y los resultados de las filas se ponen al día.
  useEffect(() => {
    if (vivaAlEmpezar.current && !enCurso) {
      vivaAlEmpezar.current = false;
      router.refresh();
    }
  }, [enCurso, router]);

  async function cancelar() {
    const ok = await confirm({
      title: texto("Cancel the run?"),
      description:
        texto("It stops and you're only charged for what was already spent. Whatever it managed to test stays in the report."),
      confirmLabel: texto("Cancel run"),
      cancelLabel: texto("Keep testing"),
    });
    if (!ok) return;
    await run(async () => {
      const res = await llamar(
        rutaDePruebas(agenteId, `/runs/${informe.id}/cancel`),
        "POST",
      );
      if (!res.ok)
        return {
          ok: false,
          status: res.status,
          error: res.error,
          code: res.code,
        };
      await recargar();
      return { ok: true, success: texto("Run canceled.") };
    });
  }

  const estado = estadoDeCorrida(informe.estado);
  const fallaron = cuantosFallaron(informe);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="ghost" size="sm" onClick={onVolver}>
          <ArrowLeft aria-hidden className="h-4 w-4" />
          {texto("Back to scenarios")}
        </Button>
        <h2 className="flex-1 font-display text-sh-block text-headline">
          {enCurso ? texto("Testing {nombre}", { nombre }) : texto("Run result")}
        </h2>
        <Badge variant={estado.tono}>{estado.label}</Badge>
        {enCurso && puedeEditar && (
          <Button
            variant="outline"
            onClick={() => void cancelar()}
            loading={pending}
          >
            {texto("Cancel run")}
          </Button>
        )}
        {!enCurso && puedeEditar && fallaron > 0 && (
          <Button onClick={() => onVolverAProbar(informe.id, fallaron)}>
            {fallaron === 1
              ? texto("Retest the one that failed")
              : texto("Retest the {number} that failed", { number: formatNumber(fallaron) })}
          </Button>
        )}
      </div>

      {errorDeSondeo && enCurso && (
        <p
          role="status"
          className="rounded-md bg-status-warning-bg px-3 py-2 text-sm text-status-warning-fg"
        >
          {texto("We couldn't update the progress. The run continues; we'll try again in a few seconds.")}
        </p>
      )}

      {enCurso ? <Avance informe={informe} /> : <Resumen informe={informe} />}

      {enCurso ? (
        <TablaDeAvance informe={informe} />
      ) : (
        <InformeDetallado
          agenteId={agenteId}
          informe={informe}
          puedeEditar={puedeEditar}
          onCambio={recargar}
        />
      )}
    </div>
  );
}

function Avance({ informe }: { informe: PruebasInforme }) {
  const { hechos, total } = informe.progreso;
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border-soft bg-surface p-5">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="font-display text-3xl font-bold tabular-nums text-headline">
          {texto("{number} of {number2}", { number: formatNumber(hechos), number2: formatNumber(total) })}
        </span>
        <span className="flex-1 text-sm text-body">
          {informe.k === 1 ? texto("tests finished · 1 repetition per scenario") : texto("tests finished · {number} repetitions per scenario", { number: formatNumber(informe.k) })}
        </span>
        <span className="text-sm tabular-nums text-body">
          {texto("Spent {number} of {number2} estimated credits", { number: formatNumber(Math.round(informe.creditos_reales)), number2: formatNumber(Math.round(informe.creditos_estimados)) })}
        </span>
      </div>
      <Progress
        value={hechos}
        max={Math.max(total, 1)}
        label={texto("Run progress")}
        valueText={`${porcentajeDeAvance(informe)}${signoPct()}`}
      />
      <p className="text-xs text-text-soft">
        {texto("You can leave this page: the run continues and the progress waits for you here. It stops on its own if it goes over {number} credits.", { number: formatNumber(Math.round(informe.tope_creditos)) })}
      </p>
    </div>
  );
}

function TablaDeAvance({ informe }: { informe: PruebasInforme }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-border-soft bg-surface">
      <table className="w-full text-sm">
        <caption className="sr-only">{texto("Progress of each scenario")}</caption>
        <thead className="bg-hover text-xs uppercase tracking-wide text-body">
          <tr>
            <th scope="col" className="px-5 py-3 text-left font-medium">
              {texto("Scenario")}
            </th>
            <th scope="col" className="px-5 py-3 text-left font-medium">
              {texto("Status")}
            </th>
            <th scope="col" className="px-5 py-3 text-left font-medium">
              {texto("Result")}
            </th>
          </tr>
        </thead>
        <tbody>
          {informe.escenarios.map((e) => {
            const avance = avanceDeEscenario(e, informe.k);
            const r = resultadoDeEscenario(e);
            const terminado = e.intentos.length >= informe.k;
            return (
              <tr key={e.case_id} className="border-t border-border-soft">
                <th
                  scope="row"
                  className="px-5 py-3 text-left font-normal text-headline"
                >
                  {e.titulo}
                </th>
                <td className="px-5 py-3 text-body">{avance.label}</td>
                <td className="px-5 py-3">
                  {terminado && r.estado !== "sin_probar" ? (
                    <Badge variant={r.tono}>{r.label}</Badge>
                  ) : (
                    <span className="text-text-soft">—</span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function Resumen({ informe }: { informe: PruebasInforme }) {
  const { pasan, fallan, no_se_pudo_probar, juez_equivocado, porcentaje } =
    informe.resumen;
  const juzgadas = pasan + fallan;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-3 sm:flex-row">
        <Cifra etiqueta={texto("Passed||pasaron")} tono="success">
          {formatNumber(pasan)}{" "}
          <span className="text-sm font-normal text-body">
            {texto("of {number}{value}", { number: formatNumber(juzgadas), value: porcentaje !== null ? ` · ${formatNumber(porcentaje)}${signoPct()}` : "" })}
          </span>
        </Cifra>
        <Cifra etiqueta={texto("Failed||fallaron")} tono={fallan > 0 ? "danger" : undefined}>
          {formatNumber(fallan)}
        </Cifra>
        <Cifra etiqueta={texto("Cost")}>
          {formatNumber(Math.round(informe.creditos_reales))}{" "}
          <span className="text-sm font-normal text-body">
            {texto("credits · {number} from the free quota", { number: formatNumber(Math.round(informe.creditos_reales_de_cuota)) })}
          </span>
        </Cifra>
      </div>
      {(no_se_pudo_probar > 0 || juez_equivocado > 0) && (
        <p className="text-sm text-text-soft">
          {no_se_pudo_probar > 0 &&
            (no_se_pudo_probar === 1
              ? `${texto("1 test couldn't be run and doesn't count.")} `
              : `${texto("{number} tests couldn't be run and don't count.", { number: formatNumber(no_se_pudo_probar) })} `)}
          {juez_equivocado > 0 &&
            (juez_equivocado === 1
              ? texto("You marked 1 test as “not a failure”: it doesn't count.")
              : texto("You marked {number} tests as “not a failure”: they don't count.", { number: formatNumber(juez_equivocado) }))}
        </p>
      )}
    </div>
  );
}

function InformeDetallado({
  agenteId,
  informe,
  puedeEditar,
  onCambio,
}: {
  agenteId: string;
  informe: PruebasInforme;
  puedeEditar: boolean;
  onCambio: () => Promise<PruebasInforme | null>;
}) {
  const escenarios = ordenarPorFalla(informe.escenarios);
  const [elegido, setElegido] = useState<string | null>(null);
  const [intentoElegido, setIntentoElegido] = useState<number | null>(null);
  if (escenarios.length === 0) {
    return (
      <p className="text-sm text-text-soft">
        {texto("This run didn't get to test any scenario.")}
      </p>
    );
  }
  const actual = escenarios.find((e) => e.case_id === elegido) ?? escenarios[0];
  // Si hay varias repeticiones, se abre primero una que falló.
  const intentos = actual.intentos;
  const primeraFalla =
    intentos.find((i) => i.estado === "falla" && !i.juez_equivocado) ??
    intentos[0];
  const intento =
    intentos.find((i) => i.intento === intentoElegido) ?? primeraFalla;

  return (
    <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
      <nav
        aria-label={texto("Run scenarios")}
        className="overflow-hidden rounded-lg border border-border-soft bg-surface lg:w-80 lg:shrink-0"
      >
        <p className="bg-hover px-5 py-3 text-xs font-medium uppercase tracking-wide text-body">
          {texto("Scenarios")}
        </p>
        <ul>
          {escenarios.map((e) => {
            const r = resultadoDeEscenario(e);
            const activo = e.case_id === actual.case_id;
            return (
              <li
                key={e.case_id}
                className="border-t border-border-soft first:border-t-0"
              >
                <button
                  type="button"
                  aria-current={activo ? "true" : undefined}
                  onClick={() => {
                    setElegido(e.case_id);
                    setIntentoElegido(null);
                  }}
                  className={cn(
                    "flex w-full items-center gap-2 px-5 py-3 text-left text-sm transition-colors hover:bg-hover focus-visible:outline-2 focus-visible:-outline-offset-2",
                    activo &&
                      (r.estado === "falla"
                        ? "bg-status-danger-bg"
                        : "bg-hover"),
                  )}
                >
                  <Badge variant={r.tono}>{r.label}</Badge>
                  <span className="min-w-0 flex-1 text-headline">
                    {e.titulo}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="flex min-w-0 flex-1 flex-col gap-4">
        <DetalleDeEscenario
          agenteId={agenteId}
          informe={informe}
          escenario={actual}
          intento={intento}
          onElegirIntento={setIntentoElegido}
          puedeEditar={puedeEditar}
          onCambio={onCambio}
        />
      </div>
    </div>
  );
}

function DetalleDeEscenario({
  agenteId,
  informe,
  escenario,
  intento,
  onElegirIntento,
  puedeEditar,
  onCambio,
}: {
  agenteId: string;
  informe: PruebasInforme;
  escenario: PruebasEscenarioInforme;
  intento: PruebasIntento | undefined;
  onElegirIntento: (n: number) => void;
  puedeEditar: boolean;
  onCambio: () => Promise<PruebasInforme | null>;
}) {
  if (!intento) {
    return (
      <div className="rounded-lg border border-border-soft bg-surface p-5 text-sm text-text-soft">
        {texto("This scenario didn't get tested in the run.")}
      </div>
    );
  }
  const estado = ESTADO_DE_INTENTO[intento.estado];
  const fin = finDeIntento(intento.fin);
  return (
    <>
      <div className="flex flex-col gap-3 rounded-lg border border-border-soft bg-surface p-5">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="flex-1 font-display text-lg font-semibold text-headline">
            {escenario.titulo}
          </h3>
          <Badge variant={intento.juez_equivocado ? "neutral" : estado.tono}>
            {intento.juez_equivocado ? texto("Not a failure") : estado.label}
          </Badge>
        </div>
        {escenario.intentos.length > 1 && (
          <SegmentedControl
            label={texto("Repetition")}
            value={String(intento.intento)}
            className="self-start"
            options={escenario.intentos.map((i) => ({
              value: String(i.intento),
              label: `${i.intento}`,
            }))}
            onChange={(v) => onElegirIntento(Number(v))}
          />
        )}
        {intento.estado === "falla" && intento.razon && (
          <p className="text-sm text-body">
            <b className="font-medium text-headline">{texto("Why it failed:")}</b>{" "}
            {intento.criterio_incumplido ? (
              <>{texto("the criterion “{criterio_incumplido}” wasn't met.", { criterio_incumplido: intento.criterio_incumplido })} </>
            ) : null}
            {intento.razon}
          </p>
        )}
        {intento.estado === "pasa" && intento.razon && (
          <p className="text-sm text-body">{intento.razon}</p>
        )}
        {intento.estado === "no_se_pudo_probar" && (
          <p className="text-sm text-body">
            {intento.razon ??
              texto("An action in this scenario has no simulator, so it couldn't be tested without affecting your data. It doesn't count as an agent failure.")}
          </p>
        )}
        {fin && <p className="text-xs text-text-soft">{fin}</p>}
        <Conversacion intento={intento} />
        {intento.tools_llamadas.length > 0 && (
          <p className="text-xs text-text-soft">
            {texto("Actions the agent used: {tools_llamadas}.", { tools_llamadas: intento.tools_llamadas.join(", ") })}
          </p>
        )}
      </div>

      {intento.estado === "falla" && (
        <ArregloSugerido
          agenteId={agenteId}
          informe={informe}
          intento={intento}
          puedeEditar={puedeEditar}
          onCambio={onCambio}
        />
      )}
    </>
  );
}

function Conversacion({ intento }: { intento: PruebasIntento }) {
  if (intento.transcripcion.length === 0)
    return (
      <p className="text-sm text-text-soft">
        {texto("There's no conversation left to show.")}
      </p>
    );
  return (
    <ol
      aria-label={texto("Simulated conversation")}
      className="flex flex-col gap-1.5 rounded-lg bg-bg-deep p-3 text-sm"
    >
      {intento.transcripcion.map((t, i) => (
        <li key={i} className="flex gap-2">
          <span
            className={cn(
              "w-16 shrink-0 font-medium",
              t.quien === "agente" ? "text-link" : "text-text-soft",
            )}
          >
            {t.quien === "agente" ? texto("Agent") : texto("Customer")}
          </span>
          <span className="min-w-0 whitespace-pre-wrap text-headline">
            {t.texto}
          </span>
        </li>
      ))}
    </ol>
  );
}

function ArregloSugerido({
  agenteId,
  informe,
  intento,
  puedeEditar,
  onCambio,
}: {
  agenteId: string;
  informe: PruebasInforme;
  intento: PruebasIntento;
  puedeEditar: boolean;
  onCambio: () => Promise<PruebasInforme | null>;
}) {
  const confirm = useConfirm();
  const router = useRouter();
  const { run, pending } = useAction({ refresh: false });
  const arreglo: PruebasArreglo | null = intento.arreglo;

  async function aplicar() {
    if (!arreglo || informe.borrador_lock_version == null) return;
    const lock = informe.borrador_lock_version;
    const ok = await confirm({
      title: texto("Apply the fix to the draft?"),
      description:
        texto("It's written to your agent's draft, without publishing: the agent serving your customers doesn't change until you publish. You can review it in Customize before publishing."),
      confirmLabel: texto("Apply to draft"),
      destructive: false,
    });
    if (!ok) return;
    await run(async () => {
      const res = await llamar(
        rutaDePruebas(agenteId, `/results/${intento.result_id}/apply`),
        "POST",
        { confirmo: true, lock_version: lock },
      );
      if (!res.ok) {
        // El borrador cambió o el arreglo ya no aplica: se muestra el informe al día.
        void onCambio();
        return {
          ok: false,
          status: res.status,
          error: res.error,
          code: res.code,
        };
      }
      await onCambio();
      router.refresh();
      return {
        ok: true,
        success:
          texto("Done: the fix is in the draft. Review it and publish whenever you want."),
      };
    });
  }

  async function marcar(equivocado: boolean) {
    if (equivocado) {
      const ok = await confirm({
        title: texto("Is this not a failure?"),
        description:
          texto("The test stops counting in the percentage and isn't repeated when you retest the failed ones. You can undo it later."),
        confirmLabel: texto("Yes, it's not a failure"),
        destructive: false,
      });
      if (!ok) return;
    }
    await run(async () => {
      const res = await llamar(
        rutaDePruebas(
          agenteId,
          `/results/${intento.result_id}/wrong-judge`,
        ),
        "POST",
        { juez_equivocado: equivocado },
      );
      if (!res.ok)
        return {
          ok: false,
          status: res.status,
          error: res.error,
          code: res.code,
        };
      await onCambio();
      return {
        ok: true,
        success: equivocado
          ? texto("Done: this test no longer counts as a failure.")
          : texto("Done: this test counts again."),
      };
    });
  }

  if (intento.juez_equivocado) {
    return (
      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border-soft bg-surface p-5 text-sm text-body">
        <span className="flex-1">
          {texto("You marked this test as “not a failure”: it doesn't count in the result.")}
        </span>
        {puedeEditar && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => void marcar(false)}
            loading={pending}
          >
            {texto("Count it again")}
          </Button>
        )}
      </div>
    );
  }

  const aplicado = intento.arreglo_aplicado_en != null;
  const motivo = motivoNoAplicable(
    arreglo?.motivo_no_aplicable,
    arreglo?.seccion,
  );
  const puedeAplicar =
    puedeEditar &&
    arreglo?.aplicable === true &&
    informe.borrador_lock_version != null &&
    !aplicado;

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-focus/40 bg-surface p-5">
      <p className="text-xs font-medium uppercase tracking-wide text-link">
        {texto("Suggested fix")}
      </p>
      {!arreglo ? (
        <p className="text-sm text-body">
          {texto("This failure has no suggested fix. Review the conversation and adjust your agent in Customize.")}
        </p>
      ) : (
        <>
          <p className="text-sm text-headline">
            {TITULO_DE_ARREGLO[arreglo.tipo]}
          </p>
          <p className="text-sm text-body">{arreglo.porque}</p>
          {arreglo.regla && (
            <p className="rounded-md border border-status-success-fg/30 bg-status-success-bg px-4 py-3 text-sm text-headline">
              <span className="font-semibold text-status-success-fg">
                + {TIPO_DE_ARREGLO.regla}{" "}
              </span>
              {arreglo.regla.phrases?.length
                ? arreglo.regla.phrases.join(" · ")
                : arreglo.regla.name}
            </p>
          )}
          {arreglo.texto && arreglo.tipo !== "regla" && (
            <p className="whitespace-pre-wrap rounded-md border border-status-success-fg/30 bg-status-success-bg px-4 py-3 text-sm text-headline">
              <span className="font-semibold text-status-success-fg">
                + {TIPO_DE_ARREGLO[arreglo.tipo]}{" "}
              </span>
              {arreglo.texto}
            </p>
          )}
          {arreglo.diff.length > 0 && (
            <ul
              aria-label={texto("What would change in the draft")}
              className="flex flex-col gap-2 text-xs"
            >
              {arreglo.diff.map((c) => (
                <li key={c.ruta} className="rounded-md bg-bg-deep p-3">
                  <p className="mb-1 font-medium text-body">
                    {rutaEnPalabras(c.ruta)}
                  </p>
                  {c.antes !== null && c.antes !== undefined && (
                    <pre className="whitespace-pre-wrap text-status-danger-fg">
                      − {valorDeCambio(c.antes)}
                    </pre>
                  )}
                  <pre className="whitespace-pre-wrap text-status-success-fg">
                    + {valorDeCambio(c.despues)}
                  </pre>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {aplicado && (
        <p role="status" className="text-sm text-status-success-fg">
          {tr("This fix is already in the draft. <0>Review and publish</0>", {}, [(dentro) => <Link
            className="underline underline-offset-2"
            href={rutaDePersonalizar(agenteId, { paso: "publicar" })}
          >{dentro}</Link>])}
        </p>
      )}
      {!aplicado && motivo && (
        <p className="text-sm text-text-soft">{motivo}</p>
      )}
      {puedeEditar && (
        <div className="flex flex-wrap items-center gap-3">
          <Button
            onClick={() => void aplicar()}
            disabled={!puedeAplicar}
            loading={pending}
          >
            {texto("Apply to draft")}
          </Button>
          <Button
            variant="outline"
            onClick={() => void marcar(true)}
            disabled={pending}
          >
            {texto("This isn't a failure")}
          </Button>
          <span className="flex-1 text-right text-xs text-text-soft">
            {texto("It isn't published automatically: you review the draft and publish it yourself.")}
          </span>
        </div>
      )}
    </div>
  );
}
