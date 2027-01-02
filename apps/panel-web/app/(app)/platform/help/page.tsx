import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { PreguntaRecibida } from "@/components/ayuda/pregunta-recibida";
import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { KpiTile } from "@/components/ui/kpi-tile";
import { PageHeader } from "@/components/ui/page-header";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { apiFetch, getBusinessTimezone } from "@/lib/api/server";
import type { AyudaConsultasRecibidas, AyudaResumen, Me } from "@/lib/api/types";
import {
  ETIQUETA_DE_PESTANA,
  ORDEN,
  avanceDelTope,
  consultaDePreguntas,
  enlaceDeAyuda,
  mesDe,
  mesVecino,
  nombreDelMes,
  pestanaDe,
  type FiltrosDeAyuda,
} from "@/lib/ayuda/bandeja";
import { formatNumber, formatUsd } from "@/lib/format";
import { t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Help chat") };
}

/**
 * Plataforma → Chat de ayuda (SPEC-64, ADR-0240, HU-AYU-07): lo que preguntan los negocios, para saber qué le falta a la
 * guía, y cuánto va gastado del tope del mes. Solo el master; el tester y el resto vuelven al resumen.
 */
export default async function ChatDeAyudaDePlataformaPage({ searchParams }: { searchParams: Promise<FiltrosDeAyuda> }) {
  const sp = await searchParams;
  const me = await apiFetch<Me>("/admin/me");
  if (!me.ok || me.data.role !== "master") redirect("/dashboard");
  const mes = mesDe(sp);
  const [resumen, preguntas, zona] = await Promise.all([
    apiFetch<AyudaResumen>(`/platform/ayuda/resumen?mes=${mes}`),
    apiFetch<AyudaConsultasRecibidas>(`/platform/ayuda/consultas${consultaDePreguntas(sp)}`),
    getBusinessTimezone(),
  ]);
  if ((!resumen.ok && resumen.status === 403) || (!preguntas.ok && preguntas.status === 403)) redirect("/dashboard");

  const actual = mesDe({});
  const pestana = pestanaDe(sp);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t("Help chat")}
        description={t("What businesses ask in the help chat, so you know what the guide is missing, and how much it costs.")}
      />

      {resumen.ok && !resumen.data.encendida && (
        <p role="note" className="rounded-md border border-border-soft bg-surface px-4 py-3 text-sm text-body">
          {t("The help chat is turned off in this environment (AYUDA_ENABLED). Here you can see what was asked before.")}
        </p>
      )}

      <section aria-labelledby="cifras" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="cifras" className="text-sh-block text-headline first-letter:uppercase">
            {nombreDelMes(mes)}
          </h2>
          <nav aria-label={t("Month")} className="flex gap-2">
            <Button asChild variant="outline" size="sm">
              <Link href={enlaceDeAyuda(sp, { mes: mesVecino(mes, -1) })} scroll={false}>
                <ChevronLeft className="h-4 w-4" aria-hidden />
                {t("Previous month")}
              </Link>
            </Button>
            {mes < actual && (
              <Button asChild variant="outline" size="sm">
                <Link href={enlaceDeAyuda(sp, { mes: mesVecino(mes, 1) })} scroll={false}>
                  {t("Next month")}
                  <ChevronRight className="h-4 w-4" aria-hidden />
                </Link>
              </Button>
            )}
          </nav>
        </div>
        {resumen.ok ? <Cifras r={resumen.data} /> : <ErrorDeCarga titulo={t("We couldn't load the month's figures")} detalle={resumen.error} />}
      </section>

      <section aria-labelledby="preguntas" className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h2 id="preguntas" className="text-sh-block text-headline">
            {t("Questions")}
          </h2>
          <p className="text-sm text-text-soft">{t("From all businesses and every month, newest first.")}</p>
        </div>
        <div className="max-sm:-mx-4 max-sm:overflow-x-auto max-sm:px-4">
          <SegmentedControl
            label={t("Which questions")}
            value={pestana}
            options={ORDEN.map((p) => ({
              value: p,
              label: ETIQUETA_DE_PESTANA[p],
              href: enlaceDeAyuda(sp, { ver: p === ORDEN[0] ? undefined : p }),
            }))}
            className="w-max"
          />
        </div>
        {!preguntas.ok ? (
          <ErrorDeCarga titulo={t("We couldn't load the questions")} detalle={preguntas.error} />
        ) : preguntas.data.items.length === 0 ? (
          <EmptyState
            title={sp.cursor ? t("No more questions") : t("No questions here")}
            description={sp.cursor ? t("You've seen all of them.") : t("When someone asks a question of this kind, it will appear here.")}
          />
        ) : (
          <ul className="overflow-hidden rounded-lg border border-border-soft bg-surface">
            {preguntas.data.items.map((c) => (
              <PreguntaRecibida key={c.id} consulta={c} zona={zona} />
            ))}
          </ul>
        )}
        {preguntas.ok && (preguntas.data.next_cursor || sp.cursor) && (
          <div className="flex flex-wrap justify-end gap-2">
            {sp.cursor && (
              <Button asChild variant="outline" size="sm">
                <Link href={enlaceDeAyuda(sp)}>{t("Back to the newest||preguntas")}</Link>
              </Button>
            )}
            {preguntas.data.next_cursor && (
              <Button asChild variant="outline" size="sm">
                <Link href={enlaceDeAyuda(sp, { cursor: preguntas.data.next_cursor })}>{t("Older||preguntas")}</Link>
              </Button>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

function Cifras({ r }: { r: AyudaResumen }) {
  const { porcentaje, tono } = avanceDelTope(r);
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <KpiTile
        size="compact"
        label={t("Questions")}
        value={formatNumber(r.preguntas)}
        hint={r.fallidas > 0 ? t("{n} more failed", { n: formatNumber(r.fallidas) }) : undefined}
      />
      <KpiTile
        size="compact"
        label={t("Answered||preguntas")}
        value={r.porcentaje_respondidas === null ? "—" : `${formatNumber(r.porcentaje_respondidas)} %`}
        hint={t("{sin} unanswered · {no} didn't help", { sin: formatNumber(r.sin_respuesta), no: formatNumber(r.no_sirvieron) })}
      />
      <KpiTile
        size="compact"
        label={t("Spent")}
        value={formatUsd(r.gasto_usd, 2)}
        tone={tono}
        hint={t("{p}% of the {tope} monthly cap", { p: formatNumber(Math.round(porcentaje * 10) / 10), tope: formatUsd(r.tope_usd, 2) })}
      />
      <KpiTile
        size="compact"
        label={t("Cost per 1,000 questions")}
        value={r.usd_por_mil === null ? "—" : formatUsd(r.usd_por_mil, 2)}
        hint={t("It doesn't use the businesses' credits.")}
      />
    </div>
  );
}
