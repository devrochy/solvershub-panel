import { notFound } from "next/navigation";

import { SeccionPlegada } from "@/components/domain/cobranza/seccion-plegada";
import { TablaResponsiva } from "@/components/domain/tabla-responsiva";
import { StatusBadge } from "@/components/domain/status-badge";
import { type Column } from "@/components/ui/data-table";
import { apiFetch, getBusinessTimezone } from "@/lib/api/server";
import { fechaDeHoy } from "@/lib/cobranza/agenda";
import { MapaRuta } from "@/components/domain/cobranza/mapa-ruta";
import { comparacionConLoReal, paradasDelPlan, trayectosDelPlan } from "@/lib/cobranza/mapa-ruta";
import { ETIQUETA_ZONA, resumenDeCheckins, textoDeDistancia } from "@/lib/cobranza/checkins";
import { ETIQUETA_ESTADO, enElMapa, haceCuanto } from "@/lib/cobranza/en-campo";
import { RIESGO_STATUS, cifrasDelCierre, diasDeMora, etiquetaDeRiesgo } from "@/lib/cobranza/presentacion";
import { formatCop, formatDate, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { RouteOptimizeButton } from "../../_components/route-actions";
import { cargarCartera, type CheckInRow, type CheckIns, type ReporteDiario, type RutaCliente, type RutaOut } from "../../_lib/cartera";

export const metadata = { title: "Ruta de la cartera" };

function Posicion({ valor }: { valor: number | null }) {
  return (
    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-surface-2 text-sm font-semibold tabular-nums text-body">
      {valor ?? "—"}
    </span>
  );
}

export default async function CarteraRutaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [res, rutaRes, checkinsRes, zona] = await Promise.all([
    cargarCartera(id),
    apiFetch<RutaOut>(`/pack/cobranza/portfolios/${id}/route`),
    apiFetch<CheckIns>(`/pack/cobranza/portfolios/${id}/checkins?solo_fuera_de_zona=true&limit=50`),
    getBusinessTimezone(),
  ]);
  if (!res.ok) {
    if (res.status === 404) notFound();
    return null; // el layout ya muestra el error
  }
  const c = res.data;
  const ruta = rutaRes.ok ? rutaRes.data : { clientes: [], plan: null };
  // Tolerante a una API vieja: sin el endpoint la sección se omite.
  const checkins = checkinsRes.ok ? checkinsRes.data : null;
  // Tolerante a una API vieja (despliegue desfasado): sin campos nuevos no rompe.
  const reportesDiarios = c.reportes_diarios ?? [];

  // La lista se recorre en el orden del plan; quien no está en él va al final.
  const orden = ruta.plan?.orden ?? [];
  const posicion = (r: RutaCliente) => {
    const indice = orden.indexOf(r.id);
    return indice >= 0 ? indice + 1 : null;
  };
  const clientes = [...ruta.clientes].sort((a, b) => (posicion(a) ?? Infinity) - (posicion(b) ?? Infinity));
  const hrefCliente = (r: RutaCliente) => `/collections/portfolios/${c.id}/customers/${r.id}`;

  const trayectos = trayectosDelPlan(ruta.plan);
  const paradas = paradasDelPlan(trayectos, ruta.clientes.map((r) => ({ id: r.id, cliente: r.cliente, lat: r.lat ?? null, lng: r.lng ?? null })));
  const real = "real" in ruta ? ruta.real : null;
  // Gestor con la jornada abierta (HU-COB-11); una API vieja no lo manda.
  const gestor = "gestor" in ruta && ruta.gestor ? (enElMapa([ruta.gestor])[0] ?? null) : null;
  const frasePlanVsReal = ruta.plan ? comparacionConLoReal(ruta.plan.distancia_km, real?.km) : null;

  const resumenDelPlan = ruta.plan
    ? [
        `${formatNumber(ruta.plan.orden.length)} visitas`,
        ...(trayectos.length > 1 ? [`${formatNumber(trayectos.length)} trayectos de hasta 9 paradas`] : []),
        `${ruta.plan.distancia_km.toLocaleString("es-CO")} km`,
        `unos ${formatNumber(ruta.plan.tiempo_min)} minutos`,
        ruta.plan.fecha === fechaDeHoy(zona) ? "plan de hoy" : `plan del ${formatDate(ruta.plan.fecha)}`,
      ].join(" · ")
    : "Todavía no hay un plan. Optimiza la ruta para ordenar las visitas.";

  const rutaColumns: Column<RutaCliente>[] = [
    { key: "orden", header: "Orden", className: "w-16", cell: (r) => <Posicion valor={posicion(r)} /> },
    { key: "cliente", header: "Cliente", cell: (r) => <span className="font-medium text-headline">{r.cliente}</span> },
    { key: "riesgo", header: "Riesgo", cell: (r) => <StatusBadge value={r.riesgo} map={RIESGO_STATUS} /> },
    { key: "saldo", header: "Saldo", align: "right", cell: (r) => formatCop(r.saldo) },
    {
      key: "mora",
      header: "Mora",
      align: "right",
      cell: (r) => <span className={cn("whitespace-nowrap", r.mora > 0 ? "text-status-danger-fg" : "text-body")}>{diasDeMora(r.mora)}</span>,
    },
  ];

  const estadisticaColumns: Column<{ fecha: string; datos: Record<string, unknown> }>[] = [
    { key: "fecha", header: "Fecha", className: "w-28", cell: (e) => formatDate(e.fecha) },
    { key: "datos", header: "Cifras del cierre", cell: (e) => <span className="text-body">{cifrasDelCierre(e.datos)}</span> },
  ];

  const reporteColumns: Column<ReporteDiario>[] = [
    { key: "fecha", header: "Fecha", cell: (r) => formatDate(r.fecha) },
    {
      key: "horario",
      header: "Horario",
      cell: (r) => (
        <span className="text-body">
          {r.inicio || r.fin ? `${r.inicio || "—"} – ${r.fin || "—"}` : "—"}
        </span>
      ),
    },
    { key: "cobrado", header: "Cobrado", align: "right", cell: (r) => formatCop(r.cobrado) },
    { key: "prestado", header: "Prestado", align: "right", cell: (r) => formatCop(r.prestado) },
    { key: "visitados", header: "Visitados", align: "right", cell: (r) => formatNumber(r.visitados) },
    {
      key: "sin_pago",
      header: "Sin pago",
      align: "right",
      cell: (r) => (
        <span className={r.sin_pago > 0 ? "text-status-danger-fg" : "text-body"}>
          {formatNumber(r.sin_pago)}
        </span>
      ),
    },
  ];

  const checkinColumns: Column<CheckInRow>[] = [
    { key: "fecha", header: "Fecha", className: "w-28", cell: (r) => formatDate(r.fecha) },
    { key: "cliente", header: "Cliente", cell: (r) => <span className="font-medium text-headline">{r.cliente}</span> },
    { key: "resultado", header: "Visita", cell: (r) => (r.resultado === "pago" ? "Pago" : "Sin pago") },
    {
      key: "distancia",
      header: "Distancia al cliente",
      align: "right",
      cell: (r) => (
        <span className="whitespace-nowrap text-status-danger-fg">{textoDeDistancia(r.distancia_m)}</span>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby="ruta-de-hoy" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-col">
            <h2 id="ruta-de-hoy" className="font-display text-sh-block text-headline">
              Ruta de hoy
            </h2>
            <p className="text-sm text-body">{resumenDelPlan}</p>
          </div>
          <RouteOptimizeButton portfolioId={c.id} />
        </div>
        {(paradas.length > 0 || gestor) && (
          <MapaRuta
            paradas={paradas}
            recorridoReal={real?.puntos}
            gestor={gestor}
            className="print:hidden"
          />
        )}
        {gestor && (
          <p className="text-sm text-body">
            {gestor.nombre}: {ETIQUETA_ESTADO[gestor.estado].toLowerCase()}, último reporte {haceCuanto(gestor.reportado_en, new Date())}.
          </p>
        )}
        {frasePlanVsReal && <p className="text-sm text-body">{frasePlanVsReal} La línea punteada es el recorrido real.</p>}
        <TablaResponsiva
          etiqueta="Clientes de la ruta"
          columns={rutaColumns}
          rows={clientes}
          getRowKey={(r) => r.id}
          getRowHref={hrefCliente}
          getRowLabel={(r) => `Abrir la ficha de ${r.cliente}`}
          emptyTitle="Sin clientes para visitar"
          emptyDescription="Aparecen los clientes con préstamo vigente y cuotas pendientes."
          filaCelular={(r) => ({
            inicio: <Posicion valor={posicion(r)} />,
            titulo: r.cliente,
            detalle: `${etiquetaDeRiesgo(r.riesgo)} · ${r.mora > 0 ? `${diasDeMora(r.mora)} de mora` : "Al día"}`,
            fin: formatCop(r.saldo),
            href: hrefCliente(r),
          })}
        />
      </section>

      {checkins && (
        <section aria-labelledby="visitas-fuera-de-zona" className="flex flex-col gap-3">
          <div className="flex flex-col">
            <h2 id="visitas-fuera-de-zona" className="font-display text-sh-block text-headline">
              Visitas fuera de zona
            </h2>
            <p className="text-sm text-body">{resumenDeCheckins(checkins)}</p>
          </div>
          <TablaResponsiva
            etiqueta="Visitas fuera de zona"
            columns={checkinColumns}
            rows={checkins.items}
            getRowKey={(r) => r.id}
            density="compact"
            emptyTitle="Sin visitas fuera de zona"
            emptyDescription={`Aparecen aquí las visitas registradas a más de ${checkins.radio_m} m del cliente. No bloquean el cobro.`}
            filaCelular={(r) => ({
              titulo: r.cliente,
              detalle: `${formatDate(r.fecha)} · ${ETIQUETA_ZONA[r.zona_estado ?? ""] ?? ""}`,
              fin: textoDeDistancia(r.distancia_m),
            })}
          />
        </section>
      )}

      <section aria-labelledby="historial-ruta" className="flex flex-col gap-3">
        <h2 id="historial-ruta" className="font-display text-sh-block text-headline">
          Historial de la ruta
        </h2>
        <SeccionPlegada titulo="Reportes diarios" conteo={reportesDiarios.length} nivel="h3">
          <TablaResponsiva
            etiqueta="Reportes diarios"
            columns={reporteColumns}
            rows={reportesDiarios}
            getRowKey={(r) => r.fecha}
            density="compact"
            emptyTitle="Sin reportes diarios"
            emptyDescription="Los cierres que genera la app de campo aparecerán aquí."
            filaCelular={(r) => ({
              titulo: formatDate(r.fecha),
              detalle: `${formatNumber(r.visitados)} visitados · ${formatNumber(r.sin_pago)} sin pago`,
              fin: formatCop(r.cobrado),
            })}
          />
        </SeccionPlegada>
        <SeccionPlegada titulo="Cierres del día" conteo={c.estadisticas.length} nivel="h3">
          <TablaResponsiva
            etiqueta="Cierres del día"
            columns={estadisticaColumns}
            rows={c.estadisticas}
            getRowKey={(e, i) => `${e.fecha}-${i}`}
            density="compact"
            emptyTitle="Sin cierres"
            emptyDescription="Genera el cierre del día desde la pestaña Caja para ver aquí sus números."
            filaCelular={(e) => ({ titulo: formatDate(e.fecha), detalle: cifrasDelCierre(e.datos) })}
          />
        </SeccionPlegada>
      </section>
    </div>
  );
}
