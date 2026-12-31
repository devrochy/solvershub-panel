import type { ReactNode } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";

import { Sparkline } from "@/components/dataviz";
import { Badge } from "@/components/ui/badge";
import { EstadoDeError } from "@/components/ui/estado-de-error";
import { KpiTile } from "@/components/ui/kpi-tile";
import type { AgenteResumen, KpiResumen, ModuloResumen, ResumenPorAgente } from "@/lib/api/types";
import { tipoDeAgente } from "@/lib/agentes";
import { ZONA_POR_DEFECTO } from "@/lib/fechas";
import { formatDateTime } from "@/lib/format";
import { propsDeKpi } from "@/lib/resumen/kpi";
import { RUTA_MEJORAR_PLAN, TEXTO_MEJORAR_PLAN } from "@/lib/plan-limite";
import { agentesConTarjeta, cifrasDelTitulo, llevaInsignia, modulosSinAgente } from "@/lib/resumen/resumen-agente";

import { ActividadDeAgentes } from "./actividad-agentes";
import { TarjetaPlegable } from "./tarjeta-plegable";
import { localized, t } from "@/lib/i18n";
import { deLaApi } from "@/lib/i18n/de-la-api";

/**
 * Resumen por agente (ADR-0171, SPEC-29): en secciones que se leen de arriba abajo. Primero el
 * negocio entero («Todo el negocio»), después la evolución diaria y, al final, una tarjeta plegable
 * por agente con lo que gestiona. Cada cifra lleva a la pantalla que la explica.
 */

/** Cómo lo dice el negocio: el backend sigue llamando «turnos» a las respuestas del agente. */
const ETIQUETA_DEL_RESUMEN: Record<string, string> = localized(() => ({ turnos: t("Agent replies") }));

function propsDelResumen(k: KpiResumen, dias: number) {
  return { ...propsDeKpi(k, dias), label: ETIQUETA_DEL_RESUMEN[k.id] ?? deLaApi(k.label) };
}

function Seccion({ id, titulo, children }: { id: string; titulo: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <h2 id={id} className="font-display text-sh-block text-headline">
        {titulo}
      </h2>
      {children}
    </section>
  );
}

function Grilla({ kpis, dias }: { kpis: KpiResumen[]; dias: number }) {
  // Con la columna «Te esperan» al lado, solo hay ancho para cuatro en pantallas grandes.
  return (
    <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-4">
      {kpis.map((k) => (
        <KpiTile key={k.id} {...propsDelResumen(k, dias)} />
      ))}
    </div>
  );
}

function Modulo({ modulo, dias }: { modulo: ModuloResumen; dias: number }) {
  return (
    <section aria-label={t("{nombre} module", { nombre: modulo.nombre })} className="flex flex-col gap-3">
      <h3 className="text-sm font-medium text-headline">{modulo.nombre}</h3>
      {modulo.error ? (
        <EstadoDeError forma="en-linea" titulo={t("We couldn't load these figures")} detalle={modulo.error} />
      ) : (
        <Grilla kpis={modulo.kpis} dias={dias} />
      )}
    </section>
  );
}

/** El General: la cifra principal (conversaciones, con su tendencia) y las demás del negocio. */
function AgenteGeneral({ datos, dias, ocultarEscalaciones }: { datos: ResumenPorAgente; dias: number; ocultarEscalaciones: boolean }) {
  const { kpis, serie = [] } = datos.general;
  const principal = kpis.find((k) => k.id === "conversaciones");
  const otras = kpis.filter((k) => k !== principal && !(ocultarEscalaciones && k.id === "escalaciones_pendientes"));
  // Una cifra sin datos no ocupa una tarjeta: se dice en una línea.
  const resto = otras.filter((k) => k.valor !== null && k.valor !== undefined);
  const sinDatos = otras.filter((k) => k.valor === null || k.valor === undefined);
  const sinAgente = modulosSinAgente(datos);
  const tendencia = serie.length > 1 ? serie.map((p) => p.conversaciones) : null;

  return (
    <Seccion id="resumen-general" titulo={t("Whole business")}>
      <div className={resto.length === 1 ? "grid gap-4 sm:grid-cols-3" : "flex flex-col gap-4"}>
        {principal && (
          <KpiTile
            {...propsDelResumen(principal, dias)}
            size="hero"
            className={resto.length === 1 ? "sm:col-span-2" : undefined}
            sparkline={
              tendencia ? (
                <Sparkline values={tendencia} height={56} area label={t("Conversations per day, last {dias} days", { dias })} />
              ) : undefined
            }
          />
        )}
        {resto.length === 1 ? <KpiTile {...propsDelResumen(resto[0], dias)} /> : resto.length > 1 && <Grilla kpis={resto} dias={dias} />}
      </div>
      {sinDatos.map((k) => (
        <p key={k.id} className="text-xs text-text-soft">
          {t("{label} will appear once there's enough data.", { label: deLaApi(k.label) })}
        </p>
      ))}
      {sinAgente.length > 0 && (
        <div className="flex flex-col gap-3 rounded-lg border border-border-soft bg-surface p-4">
          <div className="flex flex-col gap-1">
            <p className="text-sm font-medium text-headline">{t("Modules without an agent")}</p>
            <p className="text-sm text-body">
              {t("These modules are active in your business, but no specialist handles them. Upgrade your plan to enable them from the panel.")}
            </p>
          </div>
          <ul className="flex flex-wrap gap-2">
            {sinAgente.slice(0, 4).map((m) => (
              <li key={m.id}>
                <Badge variant="neutral">{m.nombre}</Badge>
              </li>
            ))}
          </ul>
          <Link href={`${RUTA_MEJORAR_PLAN}?ver=planes`} className="self-start text-sm text-link hover:underline">
            {TEXTO_MEJORAR_PLAN()}
          </Link>
        </div>
      )}
    </Seccion>
  );
}

function TarjetaDeAgente({ agente, dias, abierta, timezone = ZONA_POR_DEFECTO }: { agente: AgenteResumen; dias: number; abierta: boolean; timezone?: string }) {
  const cifras = cifrasDelTitulo(agente);
  return (
    <TarjetaPlegable abierta={abierta} className="group rounded-lg border border-border-soft bg-surface">
      <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4 focus-visible:outline-2 [&::-webkit-details-marker]:hidden">
        <ChevronRight
          aria-hidden
          className="h-4 w-4 shrink-0 text-text-soft transition-transform group-open:rotate-90"
        />
        <span className="flex min-w-0 items-center gap-2">
          <span className="truncate font-display text-sm font-semibold text-headline">{agente.name}</span>
          {llevaInsignia(agente) && <Badge>{tipoDeAgente(agente.kind)}</Badge>}
        </span>
        {/* Plegada, la tarjeta resume su módulo en dos cifras; abierta, ya están en el cuerpo. */}
        <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm group-open:hidden">
          {cifras.map((c) => (
            <li key={c.id} className="whitespace-nowrap text-body">
              {c.label} <span className="font-medium tabular-nums text-headline">{c.valor}</span>
            </li>
          ))}
        </ul>
        <span className="ml-auto text-xs text-text-soft">
          {agente.ultima_actividad
            ? t("Last activity {dateTime}", { dateTime: formatDateTime(agente.ultima_actividad, timezone) })
            : t("No activity in the period")}
        </span>
      </summary>
      <div className="flex flex-col gap-6 border-t border-border-soft px-5 py-5">
        {/* Fuera del `<summary>`: un enlace dentro de un control que pliega no es accesible. */}
        <Link
          href={`/agents/${encodeURIComponent(agente.ref)}`}
          aria-label={t("View agent {name}", { name: agente.name })}
          className="self-start text-sm text-link hover:underline"
        >
          {t("View agent")}
        </Link>
        {agente.kpis.length > 0 && <Grilla kpis={agente.kpis} dias={dias} />}
        {agente.modulos.map((m) => (
          <Modulo key={m.id} modulo={m} dias={dias} />
        ))}
      </div>
    </TarjetaPlegable>
  );
}

/**
 * `despuesDelGeneral`: lo que se intercala entre «Agente general» y lo demás (los primeros pasos
 * del negocio): el Resumen abre con las cifras del negocio y no queda debajo de las bienvenidas.
 */
export function ResumenAgentes({
  datos,
  despuesDelGeneral,
  ocultarEscalaciones = false,
  timezone = ZONA_POR_DEFECTO,
}: {
  datos: ResumenPorAgente;
  despuesDelGeneral?: ReactNode;
  /** La columna «Te esperan» ya las muestra con nombre y motivo. */
  ocultarEscalaciones?: boolean;
  /** Zona del negocio (ADR-0201) para la última actividad de cada agente. */
  timezone?: string;
}) {
  const dias = datos.periodo.dias ?? 7;
  const conSerie = datos.agentes.some((a) => (a.serie?.length ?? 0) > 0);
  const agentes = agentesConTarjeta(datos);

  return (
    <div className="flex flex-col gap-8">
      {(datos.general.kpis.length > 0 || modulosSinAgente(datos).length > 0) && (
        <AgenteGeneral datos={datos} dias={dias} ocultarEscalaciones={ocultarEscalaciones} />
      )}
      {despuesDelGeneral}
      {conSerie && <ActividadDeAgentes datos={datos} />}
      {agentes.length > 0 && (
        <Seccion id="resumen-agentes" titulo={t("Agents")}>
          <div className="flex flex-col gap-3">
            {agentes.map((a, i) => (
              <TarjetaDeAgente key={a.ref} agente={a} dias={dias} abierta={i === 0} timezone={timezone} />
            ))}
          </div>
        </Seccion>
      )}
    </div>
  );
}
