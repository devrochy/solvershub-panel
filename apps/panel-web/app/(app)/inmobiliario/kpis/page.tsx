import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { KpiTile } from "@/components/ui/kpi-tile";
import { PageHeader } from "@/components/ui/page-header";
import { apiFetch } from "@/lib/api/server";
import { BASE } from "@/lib/inmobiliario";
import {
  ETAPAS_EMBUDO,
  cifra,
  lineasDeDetalle,
  mesDesplazado,
  mesEnPalabras,
  tonoKpi,
  valorKpi,
  type TableroKpis,
} from "@/lib/inmobiliario-kpis";

export const metadata = { title: "KPIs" };

const ENLACE = "rounded-md p-2 text-text-soft hover:text-headline";

/** KPIs de la vertical (HU-INMO-26): búsqueda, visitas, captación y recaudo del mes, cada uno con su definición. */
export default async function KpisPage({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  const sp = await searchParams;
  const mes = sp.mes && mesDesplazado(sp.mes, 0) ? sp.mes : undefined;
  const tablero = await apiFetch<TableroKpis>(`${BASE}/kpis${mes ? `?mes=${mes}` : ""}`);
  const header = (
    <PageHeader title="KPIs" description="Cómo le va al asistente con las consultas, las visitas, la captación y el cobro." />
  );
  if (!tablero.ok) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        <ErrorDeCarga titulo="No pudimos cargar los indicadores" detalle={tablero.error} />
      </div>
    );
  }
  const t = tablero.data;
  const anterior = mesDesplazado(t.mes, -1);
  const siguiente = mesDesplazado(t.mes, 1);
  return (
    <div className="flex flex-col gap-6">
      {header}
      <nav aria-label="Mes de los indicadores" className="flex items-center gap-2">
        <Link href={`/inmobiliario/kpis?mes=${anterior}`} className={ENLACE} aria-label="Mes anterior">
          <ChevronLeft className="h-4 w-4" aria-hidden />
        </Link>
        <h2 className="min-w-40 text-center text-sm font-medium capitalize text-headline">{mesEnPalabras(t.mes)}</h2>
        <Link href={`/inmobiliario/kpis?mes=${siguiente}`} className={ENLACE} aria-label="Mes siguiente">
          <ChevronRight className="h-4 w-4" aria-hidden />
        </Link>
      </nav>

      <section aria-label="Indicadores" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {t.kpis.map((k) => (
          <div key={k.id} className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4">
            <KpiTile label={k.nombre} value={valorKpi(k)} tone={tonoKpi(k)} />
            <dl className="flex flex-col gap-1 text-sm">
              {lineasDeDetalle(k).map(([etiqueta, valor]) => (
                <div key={etiqueta} className="flex justify-between gap-3">
                  <dt className="text-text-soft">{etiqueta}</dt>
                  <dd className="tabular-nums text-headline">{valor}</dd>
                </div>
              ))}
            </dl>
            <p className="text-xs text-text-soft">{k.definicion}</p>
          </div>
        ))}
      </section>

      <section aria-labelledby="embudo" className="flex flex-col gap-3">
        <h2 id="embudo" className="text-base font-medium text-headline">
          Embudo de oportunidades
        </h2>
        <p className="text-xs text-text-soft">{t.embudo.definicion}</p>
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-sm">
            <caption className="sr-only">Embudo de oportunidades del mes</caption>
            <thead className="bg-surface-muted text-left text-text-soft">
              <tr>
                <th scope="col" className="px-3 py-2 font-normal">Etapa</th>
                <th scope="col" className="px-3 py-2 text-right font-normal">Llegaron</th>
                <th scope="col" className="px-3 py-2 text-right font-normal">Conversión</th>
                <th scope="col" className="px-3 py-2 text-right font-normal">Mediana de días</th>
              </tr>
            </thead>
            <tbody>
              {t.embudo.pasos.map((p) => (
                <tr key={p.etapa} className="border-t border-border">
                  <th scope="row" className="px-3 py-2 text-left font-normal text-headline">{ETAPAS_EMBUDO[p.etapa] ?? p.etapa}</th>
                  <td className="px-3 py-2 text-right tabular-nums">{p.entraron}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{cifra(p.conversion_pct, " %")}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{cifra(p.mediana_dias)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
