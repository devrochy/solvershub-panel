import { notFound } from "next/navigation";

import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/ui/page-header";
import { apiFetch } from "@/lib/api/server";
import { formatCop } from "@/lib/format";
import { BASE, ESTADOS_CARGO, ESTADOS_COBRO, ESTADOS_CONTRATO, type ContratoDetalle } from "@/lib/inmobiliario";

import { Acciones } from "./acciones";

export const metadata = { title: "Contrato" };

/** Un contrato de arriendo (HU-INMO-23): sus datos, el estado del cobro y los cargos del canon. */
export default async function ContratoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const res = await apiFetch<ContratoDetalle>(`${BASE}/contratos/${id}`);
  if (!res.ok && res.status === 404) notFound();
  if (!res.ok) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title="Contrato" />
        <ErrorDeCarga titulo="No pudimos cargar el contrato" detalle={res.error} />
      </div>
    );
  }
  const c = res.data;
  const datos: [string, string][] = [
    ["Canon", `${formatCop(Number(c.canon))} / mes`],
    ["Día de pago", String(c.dia_pago)],
    ["Inicio", c.fecha_inicio],
    ["Fin", c.fecha_fin ?? "Sin fecha de fin"],
  ];
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title={`Contrato de ${formatCop(Number(c.canon))}/mes`}
        description="Contrato de arriendo"
        despuesDelTitulo={
          <>
            <Badge variant={ESTADOS_CONTRATO[c.estado]?.tono ?? "neutral"}>{ESTADOS_CONTRATO[c.estado]?.label ?? c.estado}</Badge>
            <Badge variant={ESTADOS_COBRO[c.estado_cobro]?.tono ?? "neutral"}>{ESTADOS_COBRO[c.estado_cobro]?.label ?? c.estado_cobro}</Badge>
          </>
        }
        breadcrumbs={[{ label: "Inmobiliaria" }, { label: "Contratos", href: "/inmobiliario/contratos" }, { label: "Contrato" }]}
      />

      <Acciones id={c.id} estado={c.estado} sinCobro={c.estado_cobro === "sin_suscripcion"} />

      <section aria-label="Datos" className="flex flex-col gap-2">
        <h2 className="text-base font-semibold text-headline">Datos</h2>
        <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
          {datos.map(([k, v]) => (
            <div key={k} className="flex flex-col">
              <dt className="text-xs text-text-soft">{k}</dt>
              <dd className="text-body">{v}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-label="Cargos" className="flex flex-col gap-2">
        <h2 className="text-base font-semibold text-headline">Cargos del canon</h2>
        {c.cargos.length === 0 ? (
          <p className="text-sm text-text-soft">Todavía no hay cargos.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-border-soft text-sm">
            {c.cargos.map((x) => (
              <li key={x.id} className="flex items-center justify-between gap-3 py-2">
                <span className="text-body">
                  {x.periodo}
                  {x.vencimiento ? ` · vence ${x.vencimiento}` : ""}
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
