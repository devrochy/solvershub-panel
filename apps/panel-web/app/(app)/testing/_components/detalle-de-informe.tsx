"use client";

import { useState } from "react";
import { ChevronDown, Download, Printer } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import type { QaEjecucion } from "@/lib/api/types";
import { ESTADO_PASO, fechaDeCatalogo, fechaEnPalabras, resumenDeAvance, segmentosDeProgreso, type EstadoPaso } from "@/lib/qa/estados";
import { leerInforme, type PruebaDeInforme, type SeccionDeInforme } from "@/lib/qa/informe";
import { cn } from "@/lib/utils";


import { URL_ADJUNTO } from "./api";
import { IconoEstado } from "./icono-estado";
import { localized, t } from "@/lib/i18n";

/** Nombres de entorno del informe agrupado; coinciden con la lista lateral. */
const ENTORNO_DE_INFORME: Record<string, string> = localized(() => ({
  panel: "Panel",
  apk: "APK",
  whatsapp: "WhatsApp",
  web: "Web",
  api: "API",
  otros: t("Unclassified"),
}));

/** Lo que no salió bien en un entorno, por sección: «1 falla en Agenda › Agendas». */
function lineaDeSeccion(seccion: SeccionDeInforme): string {
  const partes: string[] = [];
  for (const area of seccion.areas) {
    for (const sub of area.subsecciones.length > 0 ? area.subsecciones : [{ ...area, subseccion: "" }]) {
      const donde = sub.subseccion ? `${area.area} › ${sub.subseccion}` : area.area;
      if (sub.falla > 0) partes.push(sub.falla === 1 ? t("{falla} failure in {donde}", { falla: sub.falla, donde }) : t("{falla} failures in {donde}", { falla: sub.falla, donde }));
      if (sub.bloqueada > 0) partes.push(sub.bloqueada === 1 ? t("{bloqueada} blocked in {donde}", { bloqueada: sub.bloqueada, donde }) : t("{bloqueada} blocked in {donde}||bloqueadas-en", { bloqueada: sub.bloqueada, donde }));
      if (sub.sin_correr > 0) partes.push(t("{sin_correr} not run in {donde}", { sin_correr: sub.sin_correr, donde }));
    }
  }
  return partes.length > 0 ? partes.join(" · ") : t("All good");
}

function PruebaDelInforme({ prueba }: { prueba: PruebaDeInforme }) {
  const donde = [...new Set([prueba.modulo, prueba.grupo].filter(Boolean))];
  return (
    <Card className="break-inside-avoid">
      <CardContent className="flex flex-col gap-3 pt-5">
        <div className="flex flex-wrap items-start gap-2">
          <IconoEstado estado={prueba.estado} className="mt-1" />
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="font-medium text-headline">{prueba.titulo}</span>
            <span className="text-xs text-text-soft">{[...donde, ...prueba.hu].join(" · ")}</span>
          </div>
        </div>
        {prueba.nota && <p className="text-sm text-body">{prueba.nota}</p>}
        <ol className="flex flex-col gap-2 text-sm">
          {prueba.pasos.map((paso) => (
            <li key={paso.n} className="flex flex-col gap-1 rounded-md bg-surface-2 px-3 py-2">
              <span className="text-headline">
                {paso.n}. {paso.accion}{" "}
                <span className="text-xs text-body">
                  {paso.estado ? `— ${(ESTADO_PASO[paso.estado as EstadoPaso]?.label ?? paso.estado)}` : `— ${t("unmarked")}`}
                </span>
              </span>
              {paso.esperado && <span className="text-xs text-text-soft">{t("Expected: {esperado}", { esperado: paso.esperado })}</span>}
              {paso.nota && <span className="text-body">{t("Note: {nota}", { nota: paso.nota })}</span>}
              {paso.adjuntos.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {paso.adjuntos.map((a) =>
                    a.mimetype.startsWith("image/") ? (
                      <a key={a.id} href={URL_ADJUNTO(a.id)} target="_blank" rel="noreferrer">
                        {/* eslint-disable-next-line @next/next/no-img-element -- captura privada servida por el BFF */}
                        <img src={URL_ADJUNTO(a.id)} alt={t("Screenshot {nombre}", { nombre: a.nombre })} className="h-32 max-w-full rounded-sm border border-border-soft object-contain" />
                      </a>
                    ) : (
                      <a key={a.id} href={URL_ADJUNTO(a.id)} target="_blank" rel="noreferrer" className="text-xs text-link">
                        {a.nombre}
                      </a>
                    ),
                  )}
                </div>
              )}
            </li>
          ))}
        </ol>
      </CardContent>
    </Card>
  );
}

/**
 * Informe de una ejecución (HU-QA-03, D-SPEC-30-5). Si ya se envió muestra la foto congelada;
 * si sigue en curso, el avance en vivo. «Imprimir o guardar PDF» usa la hoja de impresión del
 * navegador (la barra lateral y la superior no se imprimen).
 */
export function DetalleDeInforme({ run }: { run: QaEjecucion }) {
  const informe = leerInforme(run.informe);
  const p = informe?.progreso ?? run.progreso;
  const segmentos = segmentosDeProgreso(p).map((s) => ({ key: s.clave, value: s.valor, label: s.label, tone: s.tono }));
  const [verResto, setVerResto] = useState(false);
  // PRU-07: primero lo que no salió bien; lo aprobado, plegado.
  const problemas = (informe?.pruebas ?? []).filter((x) => x.estado !== "ok" && x.estado !== "omitida");
  const resto = (informe?.pruebas ?? []).filter((x) => x.estado === "ok" || x.estado === "omitida");
  return (
    <article className="flex flex-col gap-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h2 className="font-display text-sh-h1 text-headline">
            {t("Report by {nombre}", { nombre: run.tester.nombre || run.tester.email })}
          </h2>
          <p className="text-sm text-body">
            {informe ? t("{ciclo_nombre} · catalog from {fechaDeCatalogo}", { ciclo_nombre: run.ciclo_nombre, fechaDeCatalogo: fechaDeCatalogo(informe.catalogo.fecha) }) : run.ciclo_nombre}
          </p>
          <p className="text-xs text-text-soft">
            {run.enviada_en ? t("Started on {fechaEnPalabras} · sent on {fechaEnPalabras2}", { fechaEnPalabras: fechaEnPalabras(run.iniciada_en), fechaEnPalabras2: fechaEnPalabras(run.enviada_en) }) : t("Started on {fechaEnPalabras}", { fechaEnPalabras: fechaEnPalabras(run.iniciada_en) })}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 print:hidden">
          {run.estado === "enviada" ? <Badge variant="success">{t("Sent")}</Badge> : <Badge variant="info">{t("In progress")}</Badge>}
          {informe && (
            <>
              <Button variant="outline" size="sm" onClick={() => window.print()}>
                <Printer aria-hidden className="h-4 w-4" /> {t("Print or save PDF")}
              </Button>
              <Button variant="outline" size="sm" asChild>
                <a href={`/api/qa/runs/${run.id}/report.md`} download>
                  <Download aria-hidden className="h-4 w-4" /> {t("Download Markdown")}
                </a>
              </Button>
            </>
          )}
        </div>
      </header>

      <Card>
        <CardContent className="flex flex-col gap-3 pt-5">
          <p className="text-sm text-body">
            <span className="font-medium text-headline">
              {t("{terminadas} of {total} tests finished", { terminadas: p.terminadas, total: p.total })}
            </span>
            {" · "}
            {resumenDeAvance(p)}
          </p>
          <Progress label={t("Progress")} value={p.terminadas} max={p.total || 1} segments={segmentos} />
          {informe?.comentario && (
            <blockquote className="border-l-2 border-focus pl-3 text-sm text-body">{informe.comentario}</blockquote>
          )}
        </CardContent>
      </Card>

      {!informe && (
        <p role="status" className="text-sm text-body">
          {t("This run hasn't been sent yet. The step-by-step detail is frozen when the tester sends their report.")}
        </p>
      )}

      {informe && problemas.length > 0 && (
        <section aria-label={t("Failures and blocks")} className="flex flex-col gap-3">
          <h3 className="font-display text-sh-block text-headline">{t("Failures and blocks ({length})", { length: problemas.length })}</h3>
          {problemas.map((prueba) => (
            <PruebaDelInforme key={prueba.slug} prueba={prueba} />
          ))}
        </section>
      )}

      {informe?.secciones && informe.secciones.length > 0 && (
        <section aria-label={t("By environment")} className="flex flex-col gap-2">
          <h3 className="font-display text-sh-block text-headline">{t("By environment")}</h3>
          <ul className="overflow-hidden rounded-lg border border-border-soft bg-surface">
            {informe.secciones.map((seccion) => (
              <li key={seccion.entorno} className="flex flex-wrap items-baseline gap-x-4 gap-y-1 border-t border-border-soft px-4 py-3 text-sm first:border-t-0">
                <span className="w-28 font-medium text-headline">{ENTORNO_DE_INFORME[seccion.entorno] ?? seccion.entorno}</span>
                <span className="w-44 tabular-nums text-body">
                  {t("{ok} of {total} passed", { ok: seccion.ok, total: seccion.total })}
                </span>
                <span className="min-w-0 flex-1 text-text-soft">{lineaDeSeccion(seccion)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {informe && resto.length > 0 && (
        <section aria-label={t("Passed and skipped")} className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-sh-block text-headline">{t("Passed and skipped ({length})", { length: resto.length })}</h3>
            <Button variant="ghost" size="sm" className="print:hidden" aria-expanded={verResto} onClick={() => setVerResto((v) => !v)}>
              <ChevronDown aria-hidden className={cn("h-4 w-4 transition-transform duration-150", !verResto && "-rotate-90")} />
              {verResto ? t("Hide the steps") : t("View the steps")}
            </Button>
          </div>
          {/* Plegadas en pantalla; en el PDF van completas. */}
          <div className={cn("flex flex-col gap-3", !verResto && "hidden print:flex")}>
            {resto.map((prueba) => (
              <PruebaDelInforme key={prueba.slug} prueba={prueba} />
            ))}
          </div>
          {!verResto && (
            <ul className="flex flex-col gap-1 text-sm text-body print:hidden">
              {resto.map((prueba) => (
                <li key={prueba.slug} className="flex items-center gap-2">
                  <IconoEstado estado={prueba.estado} />
                  {prueba.titulo}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {informe && informe.sin_correr.length > 0 && (
        <section aria-label={t("Not run")} className="flex flex-col gap-2">
          <h3 className="font-display text-sh-block text-headline">{t("Not run ({length})", { length: informe.sin_correr.length })}</h3>
          <ul className="columns-1 gap-6 text-sm text-body sm:columns-2">
            {informe.sin_correr.map((s) => (
              <li key={s.slug} className="break-inside-avoid py-0.5">
                {s.titulo}
              </li>
            ))}
          </ul>
        </section>
      )}
    </article>
  );
}
