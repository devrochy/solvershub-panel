import { redirect } from "next/navigation";

import {
  AccionesDeAlta,
  Interruptor,
  PublicarDocumento,
} from "@/app/(app)/tenants/auto-signup/_components/acciones";
import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { apiFetch } from "@/lib/api/server";
import type { AltaAutomatica, DocumentoLegal, Me, PlanResponse, VendedorAltas } from "@/lib/api/types";
import { tiempoRelativo } from "@/lib/notificaciones/tipos";
import { diaEnPalabras, versionEnPalabras } from "@/lib/plataforma";
import { localized, t as texto, tr } from "@/lib/i18n";

export function generateMetadata() {
  return { title: texto("Auto sign-up") };
}

const NOMBRES: Record<string, string> = localized(() => ({
  terminos: texto("Terms and conditions"),
  privacidad: texto("Privacy notice"),
  dpa: texto("Data processing agreement (DPA)"),
}));


/**
 * Plataforma → Alta automática (HU-SH-07, ADR-0125 de agent-core): la configuración propia
 * del agente de ventas de SolversHub, el que da de alta negocios nuevos solo cuando un
 * cliente compra un plan por WhatsApp. Por cada negocio vendedor: el interruptor ante un
 * ataque, los documentos legales vigentes (con su historial) y la cola de altas en revisión
 * para aprobar o descartar. Solo el master: un tester actúa como master en la API, pero no
 * gestiona la plataforma.
 */
export default async function AltaAutomaticaPage() {
  const [meRes, res, planes] = await Promise.all([
    apiFetch<Me>("/admin/me"),
    apiFetch<VendedorAltas[]>("/admin/platform/altas-automaticas"),
    apiFetch<PlanResponse>("/admin/plan"),
  ]);
  // PLT-04: quien no es master no llega a una página de error, vuelve a Negocios.
  if (!meRes.ok || meRes.data.role !== "master" || (!res.ok && res.status === 403)) redirect("/tenants");
  const header = <PageHeader title={texto("Auto sign-up")} helpSection="alta_automatica" />;
  if (!res.ok) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        <ErrorDeCarga titulo={texto("We couldn't load auto sign-up")} detalle={res.error} />
      </div>
    );
  }
  const nombreDePlan = (id: string | null) =>
    (id && planes.ok ? planes.data.plans.find((p) => p.id === id)?.name : null) ?? (id ? id.charAt(0).toUpperCase() + id.slice(1) : texto("No plan"));

  return (
    <div className="flex flex-col gap-6">
      {header}
      {res.data.length === 0 ? (
        <EmptyState
          title={texto("No business sells businesses")}
          description={texto("Auto sign-up is off in this environment: PROVISIONING_SELLER_TENANTS needs to be configured.")}
        />
      ) : (
        res.data.map((v) => <Vendedor key={v.id} vendedor={v} nombreDePlan={nombreDePlan} />)
      )}
    </div>
  );
}

function Documento({ d }: { d: DocumentoLegal }) {
  return (
    <li className="flex flex-wrap items-center gap-3 border-t border-border-soft px-4 py-3 first:border-t-0">
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="font-medium text-headline">{d.nombre}</span>
        <span className="text-xs text-text-soft">
          {texto("{versionEnPalabras} version · since {diaEnPalabras}", { versionEnPalabras: versionEnPalabras(d.version), diaEnPalabras: diaEnPalabras(d.vigente_desde) })}
        </span>
      </span>
      <a href={d.url} target="_blank" rel="noopener noreferrer" className="text-sm text-link hover:underline">
        {/\.pdf($|\?)/i.test(d.url) ? tr("View PDF<0> of {nombre} (opens in a new tab)</0>", { nombre: d.nombre }, [(dentro) => <span className="sr-only">{dentro}</span>]) : tr("View document<0> of {nombre} (opens in a new tab)</0>", { nombre: d.nombre }, [(dentro) => <span className="sr-only">{dentro}</span>])}
      </a>
    </li>
  );
}

async function Vendedor({ vendedor, nombreDePlan }: { vendedor: VendedorAltas; nombreDePlan: (id: string | null) => string }) {
  const base = `/admin/platform/altas-automaticas/${vendedor.id}`;
  const [altasRes, historialRes] = await Promise.all([
    apiFetch<AltaAutomatica[]>(`${base}/altas?estado=revision`),
    apiFetch<DocumentoLegal[]>(`${base}/documentos`),
  ]);
  const altas = altasRes.ok ? altasRes.data : [];
  const historial = historialRes.ok ? historialRes.data : [];
  const vigentes = new Set(vendedor.documentos.map((d) => `${d.tipo}-${d.version}`));
  const anteriores = historial.filter((d) => !vigentes.has(`${d.tipo}-${d.version}`));
  const { interruptor } = vendedor;

  return (
    <Card>
      <CardHeader className="flex-row flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <CardTitle className="flex items-center gap-2">
            {vendedor.name || vendedor.slug}
            {interruptor.pausado ? <Badge variant="danger">{texto("Paused")}</Badge> : <Badge variant="success">{texto("Active")}</Badge>}
            {!vendedor.activo && <Badge variant="warning">{texto("Business suspended")}</Badge>}
          </CardTitle>
          <CardDescription>{texto("Creates the business only when a customer buys a plan over WhatsApp.")}</CardDescription>
          {interruptor.pausado && (
            <p className="text-sm text-body">
              {interruptor.en ? interruptor.por ? texto("Paused on {diaEnPalabras} by {replace}{value}. New sign-ups stay in review.", { diaEnPalabras: diaEnPalabras(interruptor.en), replace: interruptor.por.replace(/^admin:/, ""), value: interruptor.motivo ? `: ${interruptor.motivo}` : "" }) : texto("Paused on {diaEnPalabras}{value}. New sign-ups stay in review.", { diaEnPalabras: diaEnPalabras(interruptor.en), value: interruptor.motivo ? `: ${interruptor.motivo}` : "" }) : interruptor.por ? texto("Paused by {replace}{value}. New sign-ups stay in review.", { replace: interruptor.por.replace(/^admin:/, ""), value: interruptor.motivo ? `: ${interruptor.motivo}` : "" }) : texto("Paused {value}. New sign-ups stay in review.", { value: interruptor.motivo ? `: ${interruptor.motivo}` : "" })}
            </p>
          )}
        </div>
        <Interruptor vendedor={vendedor} />
      </CardHeader>

      <CardContent className="flex flex-col gap-6">
        {/* PLT-06: primero lo que espera una decisión. */}
        <section aria-labelledby={`revision-${vendedor.id}`} className="flex flex-col gap-3">
          <h4 id={`revision-${vendedor.id}`} className="text-sm font-medium text-headline">
            {texto("Sign-ups in review ({length})", { length: altas.length })}
          </h4>
          {altas.length === 0 ? (
            <p className="text-sm text-text-soft">
              {texto("Nothing to review. Sign-ups the agent can't finish on its own show up here.")}
            </p>
          ) : (
            <ul className="overflow-hidden rounded-lg border border-border-soft bg-surface">
              {altas.map((a) => (
                <li key={a.referencia} className="flex flex-wrap items-center gap-3 border-t border-border-soft px-4 py-3 first:border-t-0">
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="font-medium text-headline">{a.motivo ?? texto("Left in review")}</span>
                    <span className="text-xs text-text-soft">
                      {a.intentos === 1 ? texto("{nombreDePlan} plan · requested {tiempoRelativo} · 1 attempt · {referencia}", { nombreDePlan: nombreDePlan(a.plan_id), tiempoRelativo: tiempoRelativo(a.created_at), referencia: a.referencia }) : texto("{nombreDePlan} plan · requested {tiempoRelativo} · {intentos} attempts · {referencia}", { nombreDePlan: nombreDePlan(a.plan_id), tiempoRelativo: tiempoRelativo(a.created_at), intentos: a.intentos, referencia: a.referencia })}
                    </span>
                  </span>
                  <AccionesDeAlta vendedor={vendedor.id} referencia={a.referencia} />
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby={`docs-${vendedor.id}`} className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <h4 id={`docs-${vendedor.id}`} className="text-sm font-medium text-headline">
              {texto("Documents the customer accepts")}
            </h4>
            <PublicarDocumento vendedor={vendedor.id} tipo={vendedor.documentos_faltantes[0]} />
          </div>
          {vendedor.documentos_faltantes.length > 0 && (
            <p role="status" className="rounded-md bg-status-warning-bg p-3 text-sm text-status-warning-fg">
              {texto("Still to publish: {documentos_faltantes}. While any is missing, the assistant doesn't ask for acceptance and every sign-up stays in review.", { documentos_faltantes: vendedor.documentos_faltantes.map((t) => NOMBRES[t] ?? t).join(", ") })}
            </p>
          )}
          {vendedor.documentos.length === 0 ? (
            <p className="text-sm text-text-soft">{texto("Publish the terms, privacy policy and DPA so the assistant asks for acceptance.")}</p>
          ) : (
            <ul className="overflow-hidden rounded-lg border border-border-soft bg-surface">
              {vendedor.documentos.map((d) => (
                <Documento key={`${d.tipo}-${d.version}`} d={d} />
              ))}
            </ul>
          )}
          {anteriores.length > 0 && (
            <details className="text-sm">
              <summary className="cursor-pointer text-link">{texto("Previous versions ({length})", { length: anteriores.length })}</summary>
              <ul className="mt-2 overflow-hidden rounded-lg border border-border-soft bg-surface">
                {anteriores.map((d) => (
                  <Documento key={`${d.tipo}-${d.version}`} d={d} />
                ))}
              </ul>
            </details>
          )}
        </section>
      </CardContent>
    </Card>
  );
}
