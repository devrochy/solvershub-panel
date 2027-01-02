"use client";

import { useState } from "react";
import { AlertTriangle, ChevronDown, ChevronUp } from "lucide-react";

import { DialogoPorcentaje } from "@/app/(app)/connections/[id]/(ficha)/versions/_components/prueba-con-una-parte";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm";
import { FormFeedback } from "@/components/ui/form-feedback";
import { Skeleton } from "@/components/ui/skeleton";
import type { Evaluation, ReleaseDiff, ReleaseSummary } from "@/lib/api/types";
import { TEXTO_PROBAR } from "@/lib/canary";
import { useFormato } from "@/components/shell/formato";
import { useAction } from "@/lib/use-action";
import {
  ETIQUETA_ESTADO,
  estadoDe,
  gruposDelDiff,
  mensajeDeError,
  publicacion,
  recorridosAMedir,
  textoPublicar,
  textoVolverAtras,
  type Estado,
} from "@/lib/versiones";
import { t } from "@/lib/i18n";

type Respuesta = { error?: string; code?: string };

async function enviar(
  url: string,
  body?: unknown,
): Promise<{ ok: boolean; status: number; json: Respuesta & Record<string, unknown> }> {
  const res = await fetch(url, {
    method: "POST",
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { ok: res.ok, status: res.status, json: (await res.json().catch(() => ({}))) as Respuesta };
}

const TONO: Record<Estado, "success" | "info" | "neutral" | "warning"> = {
  activa: "success",
  candidata: "info",
  detenida: "warning",
  anterior: "neutral",
  retirada: "warning",
};

/**
 * Lista de versiones de la conexión (HU-AOS-27). La activa permite volver a la anterior; cada
 * candidata muestra sus diferencias, el estado de las pruebas automáticas y las acciones. Las
 * acciones no se muestran a quien no puede usarlas (nunca un 403 por diseño). Con una versión en
 * prueba (HU-AOS-32) no se publica otra ni se vuelve atrás: primero se publica o se detiene la prueba.
 */
export function ListaDeVersiones({
  conexionId,
  versiones,
  mediciones,
  puedeOperar,
  puedeProbar,
  hayPrueba,
}: {
  conexionId: string;
  versiones: ReleaseSummary[];
  mediciones: Record<string, Evaluation | null>;
  puedeOperar: boolean;
  /** ¿Se ofrece «Probar con una parte»? (Agent OS v3 y permiso de operar). */
  puedeProbar: boolean;
  /** ¿Hay una versión en prueba? (de `GET /canary`, la misma fuente que el bloque de la prueba). */
  hayPrueba: boolean;
}) {
  const activa = versiones.find((v) => v.active) ?? null;
  const anterior = activa
    ? versiones.find((v) => !v.active && v.number < activa.number && v.lifecycle === "promoted")
    : undefined;
  const confirm = useConfirm();
  const { run, pending } = useAction();

  if (versiones.length === 0) {
    return (
      <p className="rounded-lg border border-border-soft bg-surface px-4 py-3 text-sm text-body">
        {t("This connection has no versions yet. They're created when you publish an agent from “Agents”.")}
      </p>
    );
  }

  const volverAtras = async () => {
    if (!anterior) return;
    const ok = await confirm({
      title: t("Go back to version {number}?", { number: anterior.number }),
      description: textoVolverAtras(anterior.number),
      confirmLabel: t("Go back to version {number}", { number: anterior.number }),
    });
    if (!ok) return;
    await run(async () => {
      const r = await enviar(`/api/connections/${conexionId}/rollback`);
      return r.ok
        ? { ok: true, success: t("The connection went back to version {number}.", { number: anterior.number }) }
        : { ok: false, status: r.status, error: mensajeDeError(r.json.code, r.json.error) };
    });
  };

  const estadoDeLa = (v: ReleaseSummary) => estadoDe(v, activa?.number ?? null);
  // A la vista, lo que se decide hoy: la activa, las candidatas y la que está en prueba. El resto, plegado.
  const vigentes = versiones.filter((v) => v.canary || ["activa", "candidata"].includes(estadoDeLa(v)));
  const historial = versiones.filter((v) => !vigentes.includes(v));
  const tarjeta = (v: ReleaseSummary) => (
    <li key={v.id}>
      <TarjetaVersion
        conexionId={conexionId}
        version={v}
        estado={estadoDeLa(v)}
        medicion={mediciones[v.id] ?? null}
        puedeOperar={puedeOperar}
        puedeProbar={puedeProbar && activa !== null}
        hayPrueba={hayPrueba}
        pending={pending}
        run={run}
        onVolverAtras={v.active && anterior && puedeOperar && !hayPrueba ? volverAtras : undefined}
        numeroAnterior={anterior?.number}
      />
    </li>
  );

  return (
    <div className="flex flex-col gap-4">
      {hayPrueba && puedeOperar && (
        <p className="rounded-lg border border-status-info-border bg-status-info-bg px-4 py-3 text-sm text-body">
          {t("There's a version being tested: publish it or stop the test before publishing another or going back to the previous one.")}
        </p>
      )}
      <ul className="flex flex-col gap-4" aria-label={t("Active version and candidates")}>
        {vigentes.map(tarjeta)}
      </ul>
      {historial.length > 0 && (
        <details className="group rounded-lg border border-border-soft bg-surface">
          <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 px-4 py-3 text-sm font-medium text-headline">
            {t("Previous versions ({length})", { length: historial.length })}
            <ChevronDown aria-hidden className="h-4 w-4 text-text-soft transition-transform group-open:rotate-180" />
          </summary>
          <ul className="flex flex-col gap-3 border-t border-border-soft p-4" aria-label={t("Previous versions")}>
            {historial.map(tarjeta)}
          </ul>
        </details>
      )}
    </div>
  );
}

function TarjetaVersion({
  conexionId,
  version: v,
  estado,
  medicion,
  puedeOperar,
  puedeProbar,
  hayPrueba,
  pending,
  run,
  onVolverAtras,
  numeroAnterior,
}: {
  conexionId: string;
  version: ReleaseSummary;
  estado: Estado;
  medicion: Evaluation | null;
  puedeOperar: boolean;
  puedeProbar: boolean;
  hayPrueba: boolean;
  pending: boolean;
  run: ReturnType<typeof useAction>["run"];
  onVolverAtras?: () => void;
  numeroAnterior?: number;
}) {
  const { fechaHora } = useFormato();
  const confirm = useConfirm();
  const [abierto, setAbierto] = useState(false);
  const [diff, setDiff] = useState<ReleaseDiff | null>(null);
  const [errorDiff, setErrorDiff] = useState<string | null>(null);
  const [probando, setProbando] = useState(false);
  const esCandidata = estado === "candidata";
  const deLaPlataforma = v.origin === "platform";
  const pub = publicacion(medicion);
  const base = `/api/connections/${conexionId}/versions/${v.id}`;

  const verDiferencias = async () => {
    const abrir = !abierto;
    setAbierto(abrir);
    if (!abrir || diff) return;
    const res = await fetch(`${base}/diferencias`);
    const json = (await res.json().catch(() => ({}))) as ReleaseDiff & Respuesta;
    if (res.ok) setDiff(json);
    else setErrorDiff(mensajeDeError(json.code, json.error));
  };

  const publicar = async () => {
    const ok = await confirm({
      title: t("Publish version {number} to everyone?", { number: v.number }),
      description: textoPublicar(v.number),
      confirmLabel: t("Publish version {number}", { number: v.number }),
      destructive: false,
    });
    if (!ok) return;
    await run(async () => {
      const r = await enviar(`${base}/publicar`);
      return r.ok
        ? { ok: true, success: t("Version {number} is published.", { number: v.number }) }
        : { ok: false, status: r.status, error: mensajeDeError(r.json.code, r.json.error) };
    });
  };

  const probar = async (percent: number) => {
    const ok = await run(async () => {
      const r = await enviar(`${base}/probar`, { percent });
      return r.ok
        ? { ok: true, success: t("Version {number} is being tested with {percent}% of new conversations.", { number: v.number, percent }) }
        : { ok: false, status: r.status, error: mensajeDeError(r.json.code, r.json.error) };
    });
    if (ok) setProbando(false);
  };

  const medir = () =>
    run(async () => {
      const r = await enviar(`${base}/medir`);
      return r.ok
        ? { ok: true, success: t("The measurement is on its way. It may take a few minutes.") }
        : { ok: false, status: r.status, error: mensajeDeError(r.json.code, r.json.error) };
    });

  const detener = async () => {
    const ok = await confirm({
      title: t("Stop version {number}?", { number: v.number }),
      description:
        t("It can't be published. If you want those same changes later, make an adjustment to the agent to create a new version."),
      confirmLabel: t("Stop version {number}", { number: v.number }),
    });
    if (!ok) return;
    await run(async () => {
      const r = await enviar(`${base}/detener`);
      return r.ok
        ? { ok: true, success: t("Version {number} is stopped.", { number: v.number }) }
        : { ok: false, status: r.status, error: mensajeDeError(r.json.code, r.json.error) };
    });
  };

  return (
    <article
      className="flex flex-col gap-3 rounded-lg border border-border-soft bg-surface p-4"
      aria-labelledby={`version-${v.id}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id={`version-${v.id}`} className="flex flex-wrap items-center gap-2 font-display text-base font-semibold text-headline">
          {t("Version {number}", { number: v.number })}
          <Badge variant={TONO[estado]}>{ETIQUETA_ESTADO[estado]}</Badge>
          {deLaPlataforma && <Badge variant="info">{t("From the platform")}</Badge>}
          {v.canary && <Badge variant="info">{t("Testing with a share")}</Badge>}
        </h3>
        <span className="text-xs text-text-soft">{fechaHora(v.created_at)}</span>
      </div>

      {deLaPlataforma && esCandidata && (
        <p className="flex gap-2 rounded-md border border-status-info-border bg-status-info-bg px-3 py-2 text-sm text-body">
          <AlertTriangle aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-status-info-fg" />
          {t("SolversHub prepared this version with a skill update. Review what changes; if you don't want it, you can stop it.")}
        </p>
      )}

      {esCandidata && (
        <p className={pub.puede ? "text-sm text-text-soft" : "text-sm text-body"} role={pub.puede ? undefined : "status"}>
          {pub.motivo ?? t("Passed the automatic tests.")}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {estado !== "activa" && (
          <Button variant="outline" size="sm" onClick={verDiferencias} aria-expanded={abierto}>
            {abierto ? <ChevronUp aria-hidden className="h-4 w-4" /> : <ChevronDown aria-hidden className="h-4 w-4" />}
            {t("View differences")}
          </Button>
        )}
        {esCandidata && puedeOperar && pub.puede && !hayPrueba && (
          <Button variant="accent" size="sm" onClick={publicar} disabled={pending}>
            {t("Publish to everyone")}
          </Button>
        )}
        {esCandidata && puedeProbar && pub.puede && !hayPrueba && (
          <Button variant="outline" size="sm" onClick={() => setProbando(true)} disabled={pending}>
            {t("Test with a share")}
          </Button>
        )}
        {esCandidata && puedeOperar && pub.medir && (
          <Button variant="outline" size="sm" onClick={medir} disabled={pending}>
            {t("Measure now")}
          </Button>
        )}
        {esCandidata && puedeOperar && !v.canary && (
          <Button variant="ghost" size="sm" onClick={detener} disabled={pending}>
            {t("Stop")}
          </Button>
        )}
        {onVolverAtras && (
          <Button variant="outline" size="sm" onClick={onVolverAtras} disabled={pending}>
            {t("Go back to version {numeroAnterior}", { numeroAnterior })}
          </Button>
        )}
      </div>

      <DialogoPorcentaje
        key={probando ? "abierto" : "cerrado"}
        abierto={probando}
        onCerrar={() => setProbando(false)}
        titulo={t("Test version {number} with a share of customers", { number: v.number })}
        descripcion={TEXTO_PROBAR()}
        confirmar={t("Start the test")}
        pending={pending}
        onConfirmar={probar}
      />

      {abierto && (
        <div className="rounded-md border border-border-soft bg-bg-deep p-3 text-sm" aria-live="polite">
          <FormFeedback error={errorDiff} />
          {!diff && !errorDiff && (
            <div role="status" aria-busy="true" aria-label={t("Loading the differences")} className="flex flex-col gap-2">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-5/6" />
              <Skeleton className="h-4 w-2/3" />
            </div>
          )}
          {diff && <Diferencias diff={diff} />}
        </div>
      )}
    </article>
  );
}

function Diferencias({ diff }: { diff: ReleaseDiff }) {
  const grupos = gruposDelDiff(diff);
  const medira = recorridosAMedir(diff);
  return (
    <div className="flex flex-col gap-3">
      <p className="text-text-soft">
        {diff.base ? t("Compared with version {base}:", { base: diff.base }) : t("It's the connection's first version:")}
      </p>
      {grupos.length === 0 && <p className="text-body">{t("It changes nothing visible in the conversation.")}</p>}
      {grupos.map((g) => (
        <section key={g.titulo} aria-label={g.titulo}>
          <h3 className="font-medium text-headline">{g.titulo}</h3>
          <ul className="mt-1 list-disc pl-5 text-body">
            {g.lineas.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
        </section>
      ))}
      {medira.length > 0 && (
        <p className="text-text-soft">{t("Paths tested before publishing: {medira}.", { medira: medira.join(", ") })}</p>
      )}
    </div>
  );
}
