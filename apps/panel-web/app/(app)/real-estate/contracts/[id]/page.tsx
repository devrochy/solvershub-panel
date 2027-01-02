import { notFound } from "next/navigation";

import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/ui/page-header";
import { apiFetch } from "@/lib/api/server";
import { puedeEscribirEn } from "@/lib/permisos-servidor";
import { formatCop } from "@/lib/format";
import { BASE, ESTADOS_CARGO, ESTADOS_COBRO, ESTADOS_CONTRATO, type ContratoDetalle } from "@/lib/inmobiliario";

import { Acciones } from "./acciones";
import { t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Contract") };
}

/** Un contrato de arriendo (HU-INMO-23): sus datos, el estado del cobro y los cargos del canon. */
export default async function ContratoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [res, puedeEditar] = await Promise.all([
    apiFetch<ContratoDetalle>(`${BASE}/contratos/${id}`),
    puedeEscribirEn("pack_inmobiliario:contratos"),
  ]);
  if (!res.ok && res.status === 404) notFound();
  if (!res.ok) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title={t("Contract")} />
        <ErrorDeCarga titulo={t("We couldn't load the contract")} detalle={res.error} />
      </div>
    );
  }
  const c = res.data;
  const datos: [string, string][] = [
    [t("Rent||canon"), t("{monto} / month", { monto: formatCop(Number(c.canon)) })],
    [t("Payment day"), String(c.dia_pago)],
    [t("Home"), c.fecha_inicio],
    [t("End"), c.fecha_fin ?? t("No end date")],
  ];
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title={t("Contract of {cop}/month", { cop: formatCop(Number(c.canon)) })}
        description={t("Lease contract")}
        despuesDelTitulo={
          <>
            <Badge variant={ESTADOS_CONTRATO[c.estado]?.tono ?? "neutral"}>{ESTADOS_CONTRATO[c.estado]?.label ?? c.estado}</Badge>
            <Badge variant={ESTADOS_COBRO[c.estado_cobro]?.tono ?? "neutral"}>{ESTADOS_COBRO[c.estado_cobro]?.label ?? c.estado_cobro}</Badge>
          </>
        }
        breadcrumbs={[{ label: t("Real estate") }, { label: t("Contracts"), href: "/real-estate/contracts" }, { label: t("Contract") }]}
      />

      {puedeEditar && <Acciones id={c.id} estado={c.estado} sinCobro={c.estado_cobro === "sin_suscripcion"} />}

      <section aria-label={t("Details")} className="flex flex-col gap-2">
        <h2 className="text-base font-semibold text-headline">{t("Details")}</h2>
        <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
          {datos.map(([k, v]) => (
            <div key={k} className="flex flex-col">
              <dt className="text-xs text-text-soft">{k}</dt>
              <dd className="text-body">{v}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-label={t("Charges")} className="flex flex-col gap-2">
        <h2 className="text-base font-semibold text-headline">{t("Rent charges")}</h2>
        {c.cargos.length === 0 ? (
          <p className="text-sm text-text-soft">{t("No charges yet.")}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-border-soft text-sm">
            {c.cargos.map((x) => (
              <li key={x.id} className="flex items-center justify-between gap-3 py-2">
                <span className="text-body">
                  {x.vencimiento ? t("{periodo} · due {vencimiento}", { periodo: x.periodo, vencimiento: x.vencimiento }) : x.periodo}
                </span>
                <span className="flex items-center gap-2">
                  <span className="text-headline">{formatCop(Number(x.monto))}</span>
                  <Badge variant={ESTADOS_CARGO[x.estado]?.tono ?? "neutral"}>{ESTADOS_CARGO[x.estado]?.label ?? x.estado}</Badge>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
