import Link from "next/link";

import { Sparkline, resumenSerie } from "@/components/dataviz";
import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/ui/page-header";
import { apiFetch } from "@/lib/api/server";
import { formatCop } from "@/lib/format";
import { BASE } from "@/lib/inmobiliario";
import {
  MESES_OPCIONES,
  OPERACIONES_MERCADO,
  POSICION_CMA,
  claveDeGrupo,
  dias,
  m2,
  nombreDeGrupo,
  seriesDelGrafico,
  variacion,
  type Estancados,
  type Mercado,
} from "@/lib/inmobiliario-mercado";

import { GraficoDePrecio } from "./_components/grafico-de-precio";
import { t as texto } from "@/lib/i18n";

export function generateMetadata() {
  return { title: texto("Market") };
}

type Filtros = { operacion?: string; tipo?: string; zona?: string; meses?: string };

function enlace(f: Filtros, cambio: Partial<Filtros>): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...f, ...cambio })) if (v) q.set(k, v);
  return `/real-estate/market?${q.toString()}`;
}

const PILDORA = "rounded-md px-3 py-1.5 text-sm";
const ACTIVA = "bg-surface-muted text-headline font-medium";
const INACTIVA = "text-text-soft hover:text-headline";

/** Mercado e inventario (HU-INMO-41): precio por m² del inventario por zona, su tendencia y los inmuebles estancados. */
export default async function MercadoPage({ searchParams }: { searchParams: Promise<Filtros> }) {
  const sp = await searchParams;
  const operacion = sp.operacion === "arriendo" ? "arriendo" : "venta";
  const meses = MESES_OPCIONES.find((m) => String(m) === sp.meses) ?? 6;
  const filtros: Filtros = { operacion, tipo: sp.tipo, zona: sp.zona, meses: String(meses) };
  const header = (
    <PageHeader title={texto("Market")} description={texto("Your inventory's price per square meter by area, how it changes and which properties have gone a while without moving.")} />
  );
  const [mercado, estancados] = await Promise.all([
    apiFetch<Mercado>(`${BASE}/mercado?operacion=${operacion}&meses=${meses}`),
    apiFetch<Estancados>(`${BASE}/mercado/estancados?operacion=${operacion}${sp.tipo ? `&tipo=${encodeURIComponent(sp.tipo)}` : ""}${sp.zona ? `&zona=${encodeURIComponent(sp.zona)}` : ""}`),
  ]);
  if (!mercado.ok) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        <ErrorDeCarga titulo={texto("We couldn't load the market")} detalle={mercado.error} />
      </div>
    );
  }
  const m = mercado.data;
  const tipos = [...new Set(m.grupos.map((g) => g.tipo))].sort();
  const zonas = [...new Set(m.grupos.map((g) => g.zona))].sort();
  const grupos = m.grupos.filter((g) => (!sp.tipo || g.tipo === sp.tipo) && (!sp.zona || g.zona === sp.zona));
  const { series, data } = seriesDelGrafico(grupos, m.meses);

  return (
    <div className="flex flex-col gap-6">
      {header}
      {m.solo_mis_inmuebles && <Badge variant="info">{texto("You only see the properties assigned to you")}</Badge>}

      <nav aria-label={texto("Market filters")} className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <div className="flex gap-1" role="group" aria-label={texto("Operations")}>
          {OPERACIONES_MERCADO.map((o) => (
            <Link key={o.value} href={enlace(filtros, { operacion: o.value })} className={`${PILDORA} ${operacion === o.value ? ACTIVA : INACTIVA}`} aria-current={operacion === o.value ? "true" : undefined}>
              {o.label}
            </Link>
          ))}
        </div>
        <div className="flex gap-1" role="group" aria-label={texto("Trend months")}>
          {MESES_OPCIONES.map((n) => (
            <Link key={n} href={enlace(filtros, { meses: String(n) })} className={`${PILDORA} ${meses === n ? ACTIVA : INACTIVA}`} aria-current={meses === n ? "true" : undefined}>
              {texto("{n} months", { n })}
            </Link>
          ))}
        </div>
        <form method="get" action="/real-estate/market" className="flex flex-wrap items-center gap-2 text-sm">
          <input type="hidden" name="operacion" value={operacion} />
          <input type="hidden" name="meses" value={meses} />
          <label className="flex items-center gap-1.5 text-text-soft">
            {texto("Area")}
            <select name="zona" defaultValue={sp.zona ?? ""} className="rounded-md border border-border bg-surface px-2 py-1 text-headline">
              <option value="">{texto("All||todas")}</option>
              {zonas.map((z) => (
                <option key={z} value={z}>{z}</option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-1.5 text-text-soft">
            {texto("Type")}
            <select name="tipo" defaultValue={sp.tipo ?? ""} className="rounded-md border border-border bg-surface px-2 py-1 text-headline">
              <option value="">{texto("All")}</option>
              {tipos.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </label>
          <button type="submit" className="rounded-md border border-border px-3 py-1 text-headline hover:bg-surface-muted">{texto("Filter")}</button>
        </form>
      </nav>

      <section aria-labelledby="precio" className="flex flex-col gap-3">
        <h2 id="precio" className="text-base font-medium text-headline">{texto("Price per m² and trend")}</h2>
        <p className="text-xs text-text-soft">{m.definicion}</p>
        {series.length > 0 && (
          <div className="rounded-lg border border-border bg-surface p-4">
            <GraficoDePrecio title={texto("Listed price per m², {operacion}", { operacion })} series={series} data={data} yFormat="currency" />
          </div>
        )}
        {grupos.length === 0 ? (
          <p className="rounded-lg border border-border p-6 text-sm text-text-soft">{sp.zona || sp.tipo ? texto("No published properties for this operation with that filter yet.") : texto("No published properties for this operation yet.")}</p>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full text-sm">
              <caption className="sr-only">{texto("Price per m² by area, type and operation")}</caption>
              <thead className="bg-surface-muted text-left text-text-soft">
                <tr>
                  <th scope="col" className="px-3 py-2 font-normal">{texto("Area")}</th>
                  <th scope="col" className="px-3 py-2 font-normal">{texto("Type")}</th>
                  <th scope="col" className="px-3 py-2 text-right font-normal">{texto("Properties")}</th>
                  <th scope="col" className="px-3 py-2 text-right font-normal">{texto("Median per m²")}</th>
                  <th scope="col" className="px-3 py-2 text-right font-normal">{texto("Days on the market")}</th>
                  <th scope="col" className="px-3 py-2 text-right font-normal">{texto("Monthly change")}</th>
                  <th scope="col" className="px-3 py-2 font-normal">{texto("Trend")}</th>
                  <th scope="col" className="px-3 py-2 text-right font-normal">{texto("Closings")}</th>
                  <th scope="col" className="px-3 py-2 text-right font-normal">{texto("Median closing per m²")}</th>
                </tr>
              </thead>
              <tbody>
                {grupos.map((g) => {
                  const valores = g.tendencia.map((p) => p.mediana_publicado_m2);
                  return (
                    <tr key={claveDeGrupo(g)} className="border-t border-border">
                      <th scope="row" className="px-3 py-2 text-left font-normal text-headline">{g.zona}</th>
                      <td className="px-3 py-2">{g.tipo}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{g.n_inmuebles}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{m2(g.mediana_m2)}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{dias(g.dias_mercado_mediana)}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{variacion(g.variacion_mensual_pct)}</td>
                      <td className="w-28 px-3 py-2">
                        {valores.filter((v) => v !== null).length >= 2 ? (
                          <Sparkline values={valores} label={`${nombreDeGrupo(g)}: ${resumenSerie(valores)}`} />
                        ) : (
                          <span className="text-text-soft">—</span>
                        )}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">{g.n_cierres}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{m2(g.mediana_cierre_m2)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section aria-labelledby="estancados" className="flex flex-col gap-3">
        <h2 id="estancados" className="text-base font-medium text-headline">{texto("Stalled")}</h2>
        {!estancados.ok ? (
          <ErrorDeCarga titulo={texto("We couldn't load the stalled properties")} detalle={estancados.error} />
        ) : (
          <>
            <p className="text-xs text-text-soft">{estancados.data.definicion}</p>
            {estancados.data.inmuebles.length === 0 ? (
              <p className="rounded-lg border border-border p-6 text-sm text-text-soft">{texto("No property has been published for more than {dias_estancado} days without visits.", { dias_estancado: estancados.data.dias_estancado })}</p>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-border">
                <table className="w-full text-sm">
                  <caption className="sr-only">{texto("Published properties without visits")}</caption>
                  <thead className="bg-surface-muted text-left text-text-soft">
                    <tr>
                      <th scope="col" className="px-3 py-2 font-normal">{texto("Property")}</th>
                      <th scope="col" className="px-3 py-2 font-normal">{texto("Area")}</th>
                      <th scope="col" className="px-3 py-2 text-right font-normal">{texto("Days published")}</th>
                      <th scope="col" className="px-3 py-2 text-right font-normal">{texto("Price")}</th>
                      <th scope="col" className="px-3 py-2 text-right font-normal">{texto("Per m²")}</th>
                      <th scope="col" className="px-3 py-2 text-right font-normal">{texto("Suggested price range")}</th>
                      <th scope="col" className="px-3 py-2 font-normal">{texto("Vs. the range")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {estancados.data.inmuebles.map((e) => {
                      const pos = e.posicion_cma ? POSICION_CMA[e.posicion_cma] : null;
                      return (
                        <tr key={`${e.inmueble_id}-${e.operacion}`} className="border-t border-border">
                          <th scope="row" className="px-3 py-2 text-left font-normal">
                            <Link href={`/real-estate/inventory/${e.inmueble_id}`} className="text-link hover:underline">{e.codigo}</Link>
                            {e.titulo && <span className="block text-xs text-text-soft">{e.titulo}</span>}
                          </th>
                          <td className="px-3 py-2">{e.zona}</td>
                          <td className="px-3 py-2 text-right tabular-nums">{e.dias_publicado}</td>
                          <td className="px-3 py-2 text-right tabular-nums">{formatCop(Number(e.precio))}</td>
                          <td className="px-3 py-2 text-right tabular-nums">{m2(e.precio_m2)}</td>
                          <td className="px-3 py-2 text-right tabular-nums">
                            {e.cma && e.cma.bajo !== null && e.cma.alto !== null ? `${formatCop(Number(e.cma.bajo))} – ${formatCop(Number(e.cma.alto))}` : texto("Not calculated")}
                          </td>
                          <td className="px-3 py-2">{pos ? <Badge variant={pos.tono}>{pos.label}</Badge> : <span className="text-text-soft">—</span>}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
