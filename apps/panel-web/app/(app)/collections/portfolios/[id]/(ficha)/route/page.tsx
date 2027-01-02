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
import { puedeEscribirCobranza } from "@/lib/cobranza/permisos";
import { RIESGO_STATUS, cifrasDelCierre, diasDeMora, etiquetaDeRiesgo } from "@/lib/cobranza/presentacion";
import { formatCop, formatDate, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { RouteOptimizeButton } from "../../_components/route-actions";
import { cargarCartera, type CheckInRow, type CheckIns, type ReporteDiario, type RutaCliente, type RutaOut } from "../../_lib/cartera";
import { localeTag, t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Portfolio route") };
}

function Posicion({ valor }: { valor: number | null }) {
  return (
    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-surface-2 text-sm font-semibold tabular-nums text-body">
      {valor ?? "—"}
    </span>
  );
}

export default async function CarteraRutaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [res, rutaRes, checkinsRes, zona, puedeEditar] = await Promise.all([
    cargarCartera(id),
    apiFetch<RutaOut>(`/pack/cobranza/portfolios/${id}/route`),
    apiFetch<CheckIns>(`/pack/cobranza/portfolios/${id}/checkins?solo_fuera_de_zona=true&limit=50`),
    getBusinessTimezone(),
    puedeEscribirCobranza("carteras"),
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
        t("{number} visits", { number: formatNumber(ruta.plan.orden.length) }),
        ...(trayectos.length > 1 ? [t("{number} legs of up to 9 stops", { number: formatNumber(trayectos.length) })] : []),
        `${ruta.plan.distancia_km.toLocaleString(localeTag())} km`,
        t("about {number} minutes", { number: formatNumber(ruta.plan.tiempo_min) }),
        ruta.plan.fecha === fechaDeHoy(zona) ? t("today's plan") : t("plan for {date}", { date: formatDate(ruta.plan.fecha) }),
      ].join(" · ")
    : puedeEditar ? t("No plan yet. Optimize the route to order the visits.") : t("No plan yet.");

  const rutaColumns: Column<RutaCliente>[] = [
    { key: "orden", header: t("Order||orden"), className: "w-16", cell: (r) => <Posicion valor={posicion(r)} /> },
    { key: "cliente", header: t("Customer"), cell: (r) => <span className="font-medium text-headline">{r.cliente}</span> },
    { key: "riesgo", header: t("Risk"), cell: (r) => <StatusBadge value={r.riesgo} map={RIESGO_STATUS} /> },
    { key: "saldo", header: t("Balance"), align: "right", cell: (r) => formatCop(r.saldo) },
    {
      key: "mora",
      header: t("Past due||mora"),
      align: "right",
      cell: (r) => <span className={cn("whitespace-nowrap", r.mora > 0 ? "text-status-danger-fg" : "text-body")}>{diasDeMora(r.mora)}</span>,
    },
  ];

  const estadisticaColumns: Column<{ fecha: string; datos: Record<string, unknown> }>[] = [
    { key: "fecha", header: t("Date"), className: "w-28", cell: (e) => formatDate(e.fecha) },
    { key: "datos", header: t("Closing figures"), cell: (e) => <span className="text-body">{cifrasDelCierre(e.datos)}</span> },
  ];

  const reporteColumns: Column<ReporteDiario>[] = [
    { key: "fecha", header: t("Date"), cell: (r) => formatDate(r.fecha) },
    {
      key: "horario",
      header: t("Business hours"),
      cell: (r) => (
        <span className="text-body">
          {r.inicio || r.fin ? `${r.inicio || "—"} – ${r.fin || "—"}` : "—"}
        </span>
      ),
    },
    { key: "cobrado", header: t("Collected"), align: "right", cell: (r) => formatCop(r.cobrado) },
    { key: "prestado", header: t("Lent"), align: "right", cell: (r) => formatCop(r.prestado) },
    { key: "visitados", header: t("Visited"), align: "right", cell: (r) => formatNumber(r.visitados) },
    {
      key: "sin_pago",
      header: t("No payment"),
      align: "right",
      cell: (r) => (
        <span className={r.sin_pago > 0 ? "text-status-danger-fg" : "text-body"}>
          {formatNumber(r.sin_pago)}
        </span>
      ),
    },
  ];

  const checkinColumns: Column<CheckInRow>[] = [
    { key: "fecha", header: t("Date"), className: "w-28", cell: (r) => formatDate(r.fecha) },
    { key: "cliente", header: t("Customer"), cell: (r) => <span className="font-medium text-headline">{r.cliente}</span> },
    { key: "resultado", header: t("Visit"), cell: (r) => (r.resultado === "pago" ? t("Payment") : t("No payment")) },
    {
      key: "distancia",
      header: t("Distance to customer"),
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
              {t("Today's route")}
            </h2>
            <p className="text-sm text-body">{resumenDelPlan}</p>
          </div>
          {puedeEditar && <RouteOptimizeButton portfolioId={c.id} />}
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
            {t("{nombre}: {ETIQUETA_ESTADO}, last report {haceCuanto}.", { nombre: gestor.nombre, ETIQUETA_ESTADO: ETIQUETA_ESTADO[gestor.estado].toLowerCase(), haceCuanto: haceCuanto(gestor.reportado_en, new Date()) })}
          </p>
        )}
        {frasePlanVsReal && <p className="text-sm text-body">{t("{frasePlanVsReal} The dotted line is the actual route.", { frasePlanVsReal })}</p>}
        <TablaResponsiva
          etiqueta={t("Route customers")}
          columns={rutaColumns}
          rows={clientes}
          getRowKey={(r) => r.id}
          getRowHref={hrefCliente}
          getRowLabel={(r) => t("Open {cliente}'s profile", { cliente: r.cliente })}
          emptyTitle={t("No customers to visit")}
          emptyDescription={t("Customers with an active loan and pending installments appear here.")}
          filaCelular={(r) => ({
            inicio: <Posicion valor={posicion(r)} />,
            titulo: r.cliente,
            detalle: r.mora > 0 ? t("{etiquetaDeRiesgo} · {diasDeMora} past due", { etiquetaDeRiesgo: etiquetaDeRiesgo(r.riesgo), diasDeMora: diasDeMora(r.mora) }) : t("{etiquetaDeRiesgo} · Up to date", { etiquetaDeRiesgo: etiquetaDeRiesgo(r.riesgo) }),
            fin: formatCop(r.saldo),
            href: hrefCliente(r),
          })}
        />
      </section>

      {checkins && (
        <section aria-labelledby="visitas-fuera-de-zona" className="flex flex-col gap-3">
          <div className="flex flex-col">
            <h2 id="visitas-fuera-de-zona" className="font-display text-sh-block text-headline">
              {t("Out-of-zone visits")}
            </h2>
            <p className="text-sm text-body">{resumenDeCheckins(checkins)}</p>
          </div>
          <TablaResponsiva
            etiqueta={t("Out-of-zone visits")}
            columns={checkinColumns}
            rows={checkins.items}
            getRowKey={(r) => r.id}
            density="compact"
            emptyTitle={t("No out-of-zone visits")}
            emptyDescription={t("Visits recorded more than {radio_m} m from the customer appear here. They don't block the collection.", { radio_m: checkins.radio_m })}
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
          {t("Route history")}
        </h2>
        <SeccionPlegada titulo={t("Daily reports")} conteo={reportesDiarios.length} nivel="h3">
          <TablaResponsiva
            etiqueta={t("Daily reports")}
            columns={reporteColumns}
            rows={reportesDiarios}
            getRowKey={(r) => r.fecha}
            density="compact"
            emptyTitle={t("No daily reports")}
            emptyDescription={t("Closings generated by the field app will appear here.")}
            filaCelular={(r) => ({
              titulo: formatDate(r.fecha),
              detalle: t("{number} visited · {number2} no payment", { number: formatNumber(r.visitados), number2: formatNumber(r.sin_pago) }),
              fin: formatCop(r.cobrado),
            })}
          />
        </SeccionPlegada>
        <SeccionPlegada titulo={t("Day closings")} conteo={c.estadisticas.length} nivel="h3">
          <TablaResponsiva
            etiqueta={t("Day closings")}
            columns={estadisticaColumns}
            rows={c.estadisticas}
            getRowKey={(e, i) => `${e.fecha}-${i}`}
            density="compact"
            emptyTitle={t("No closings")}
            emptyDescription={t("Generate the day's closing from the Cash register tab to see its numbers here.")}
            filaCelular={(e) => ({ titulo: formatDate(e.fecha), detalle: cifrasDelCierre(e.datos) })}
          />
        </SeccionPlegada>
      </section>
    </div>
  );
}
