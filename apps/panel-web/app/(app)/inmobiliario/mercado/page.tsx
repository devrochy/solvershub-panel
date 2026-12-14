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

export const metadata = { title: "Mercado" };

type Filtros = { operacion?: string; tipo?: string; zona?: string; meses?: string };

function enlace(f: Filtros, cambio: Partial<Filtros>): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...f, ...cambio })) if (v) q.set(k, v);
  return `/inmobiliario/mercado?${q.toString()}`;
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
    <PageHeader title="Mercado" description="El precio por metro cuadrado de tu inventario por zona, cómo cambia y qué inmuebles llevan tiempo sin moverse." />
  );
  const [mercado, estancados] = await Promise.all([
    apiFetch<Mercado>(`${BASE}/mercado?operacion=${operacion}&meses=${meses}`),
    apiFetch<Estancados>(`${BASE}/mercado/estancados?operacion=${operacion}${sp.tipo ? `&tipo=${encodeURIComponent(sp.tipo)}` : ""}${sp.zona ? `&zona=${encodeURIComponent(sp.zona)}` : ""}`),
  ]);
  if (!mercado.ok) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        <ErrorDeCarga titulo="No pudimos cargar el mercado" detalle={mercado.error} />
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
      {m.solo_mis_inmuebles && <Badge variant="info">Ves solo los inmuebles que tienes asignados</Badge>}

      <nav aria-label="Filtros del mercado" className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <div className="flex gap-1" role="group" aria-label="Operación">
          {OPERACIONES_MERCADO.map((o) => (
            <Link key={o.value} href={enlace(filtros, { operacion: o.value })} className={`${PILDORA} ${operacion === o.value ? ACTIVA : INACTIVA}`} aria-current={operacion === o.value ? "true" : undefined}>
              {o.label}
            </Link>
          ))}
        </div>
        <div className="flex gap-1" role="group" aria-label="Meses de tendencia">
          {MESES_OPCIONES.map((n) => (
            <Link key={n} href={enlace(filtros, { meses: String(n) })} className={`${PILDORA} ${meses === n ? ACTIVA : INACTIVA}`} aria-current={meses === n ? "true" : undefined}>
              {n} meses
            </Link>
          ))}
        </div>
        <form method="get" action="/inmobiliario/mercado" className="flex flex-wrap items-center gap-2 text-sm">
          <input type="hidden" name="operacion" value={operacion} />
          <input type="hidden" name="meses" value={meses} />
          <label className="flex items-center gap-1.5 text-text-soft">
            Zona
            <select name="zona" defaultValue={sp.zona ?? ""} className="rounded-md border border-border bg-surface px-2 py-1 text-headline">
              <option value="">Todas</option>
              {zonas.map((z) => (
                <option key={z} value={z}>{z}</option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-1.5 text-text-soft">
            Tipo
            <select name="tipo" defaultValue={sp.tipo ?? ""} className="rounded-md border border-border bg-surface px-2 py-1 text-headline">
              <option value="">Todos</option>
              {tipos.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </label>
          <button type="submit" className="rounded-md border border-border px-3 py-1 text-headline hover:bg-surface-muted">Filtrar</button>
        </form>
      </nav>

      <section aria-labelledby="precio" className="flex flex-col gap-3">
        <h2 id="precio" className="text-base font-medium text-headline">Precio por m² y tendencia</h2>
        <p className="text-xs text-text-soft">{m.definicion}</p>
        {series.length > 0 && (
          <div className="rounded-lg border border-border bg-surface p-4">
            <GraficoDePrecio title={`Precio publicado por m², ${operacion}`} series={series} data={data} yFormat="currency" />
          </div>
        )}
        {grupos.length === 0 ? (
          <p className="rounded-lg border border-border p-6 text-sm text-text-soft">Aún no hay inmuebles publicados en esta operación{sp.zona || sp.tipo ? " con ese filtro" : ""}.</p>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full text-sm">
              <caption className="sr-only">Precio por m² por zona, tipo y operación</caption>
              <thead className="bg-surface-muted text-left text-text-soft">
                <tr>
                  <th scope="col" className="px-3 py-2 font-normal">Zona</th>
                  <th scope="col" className="px-3 py-2 font-normal">Tipo</th>
                  <th scope="col" className="px-3 py-2 text-right font-normal">Inmuebles</th>
                  <th scope="col" className="px-3 py-2 text-right font-normal">Mediana por m²</th>
                  <th scope="col" className="px-3 py-2 text-right font-normal">Días en el mercado</th>
                  <th scope="col" className="px-3 py-2 text-right font-normal">Cambio mensual</th>
                  <th scope="col" className="px-3 py-2 font-normal">Tendencia</th>
                  <th scope="col" className="px-3 py-2 text-right font-normal">Cierres</th>
                  <th scope="col" className="px-3 py-2 text-right font-normal">Mediana de cierre por m²</th>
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
        <h2 id="estancados" className="text-base font-medium text-headline">Estancados</h2>
        {!estancados.ok ? (
          <ErrorDeCarga titulo="No pudimos cargar los inmuebles estancados" detalle={estancados.error} />
        ) : (
          <>
            <p className="text-xs text-text-soft">{estancados.data.definicion}</p>
            {estancados.data.inmuebles.length === 0 ? (
              <p className="rounded-lg border border-border p-6 text-sm text-text-soft">Ningún inmueble lleva más de {estancados.data.dias_estancado} días publicado sin visitas.</p>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-border">
                <table className="w-full text-sm">
                  <caption className="sr-only">Inmuebles publicados sin visitas</caption>
                  <thead className="bg-surface-muted text-left text-text-soft">
                    <tr>
                      <th scope="col" className="px-3 py-2 font-normal">Inmueble</th>
                      <th scope="col" className="px-3 py-2 font-normal">Zona</th>
                      <th scope="col" className="px-3 py-2 text-right font-normal">Días publicado</th>
                      <th scope="col" className="px-3 py-2 text-right font-normal">Precio</th>
                      <th scope="col" className="px-3 py-2 text-right font-normal">Por m²</th>
                      <th scope="col" className="px-3 py-2 text-right font-normal">Rango del precio sugerido</th>
                      <th scope="col" className="px-3 py-2 font-normal">Frente al rango</th>
                    </tr>
                  </thead>
                  <tbody>
                    {estancados.data.inmuebles.map((e) => {
                      const pos = e.posicion_cma ? POSICION_CMA[e.posicion_cma] : null;
                      return (
                        <tr key={`${e.inmueble_id}-${e.operacion}`} className="border-t border-border">
                          <th scope="row" className="px-3 py-2 text-left font-normal">
                            <Link href={`/inmobiliario/inventario/${e.inmueble_id}`} className="text-link hover:underline">{e.codigo}</Link>
                            {e.titulo && <span className="block text-xs text-text-soft">{e.titulo}</span>}
                          </th>
                          <td className="px-3 py-2">{e.zona}</td>
                          <td className="px-3 py-2 text-right tabular-nums">{e.dias_publicado}</td>
                          <td className="px-3 py-2 text-right tabular-nums">{formatCop(Number(e.precio))}</td>
                          <td className="px-3 py-2 text-right tabular-nums">{m2(e.precio_m2)}</td>
                          <td className="px-3 py-2 text-right tabular-nums">
                            {e.cma && e.cma.bajo !== null && e.cma.alto !== null ? `${formatCop(Number(e.cma.bajo))} – ${formatCop(Number(e.cma.alto))}` : "Sin calcular"}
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
