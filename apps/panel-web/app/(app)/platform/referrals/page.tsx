import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertTriangle, X } from "lucide-react";

import { AnularReferido } from "@/components/domain/referidos/anular-referido";
import { FormularioDelPrograma } from "@/components/domain/referidos/formulario-del-programa";
import { InterruptorDelPrograma } from "@/components/domain/referidos/interruptor-del-programa";
import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { StatusBadge } from "@/components/domain/status-badge";
import { TablaResponsiva } from "@/components/domain/tabla-responsiva";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Column } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { apiFetch, getBusinessTimezone } from "@/lib/api/server";
import type { Me, ReferidoFila, ReferidosBandeja, ReferidosProgramaOut } from "@/lib/api/types";
import { formatNumber } from "@/lib/format";
import { REFERIDO_FILTRO, REFERIDO_STATUS, estadoValido, fechaCorta } from "@/lib/referidos";
import {
  ESTADOS_DE_REFERIDO,
  consultaDeBandeja,
  enlaceDeBandeja,
  esUuid,
  motivoLegible,
  puedeAnular,
  viaLegible,
  type FiltrosDeBandeja,
} from "@/lib/referidos-plataforma";
import { t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Referrals") };
}

const cr = (n: number | null | undefined) => (n == null ? "—" : formatNumber(n));

function fechaDeFila(f: ReferidoFila, zona: string): string {
  if (f.estado === "en_espera" && f.libera_en) return t("Releases on {fechaCorta}", { fechaCorta: fechaCorta(f.libera_en, zona) });
  if (f.estado === "otorgado" && f.otorgado_en) return t("Delivered on {fechaCorta}", { fechaCorta: fechaCorta(f.otorgado_en, zona) });
  if (f.estado === "anulado" && f.anulado_en) return t("Voided on {fechaCorta}", { fechaCorta: fechaCorta(f.anulado_en, zona) });
  return t("Created on {fechaCorta}", { fechaCorta: fechaCorta(f.created_at, zona) });
}

/**
 * Plataforma → Referidos (SPEC-55, ADR-0214, HU-REF-12): la configuración del programa, el interruptor y la
 * bandeja de referidos de todos los negocios, con «Anular». Solo el master; el tester y el resto vuelven al resumen.
 */
export default async function ReferidosDePlataformaPage({ searchParams }: { searchParams: Promise<FiltrosDeBandeja> }) {
  const sp = await searchParams;
  const me = await apiFetch<Me>("/admin/me");
  if (!me.ok || me.data.role !== "master") redirect("/dashboard");
  const [programa, bandeja, zona] = await Promise.all([
    apiFetch<ReferidosProgramaOut>("/admin/platform/referidos/programa"),
    apiFetch<ReferidosBandeja>(`/admin/platform/referidos${consultaDeBandeja(sp)}`),
    getBusinessTimezone(),
  ]);
  if ((!programa.ok && programa.status === 403) || (!bandeja.ok && bandeja.status === 403)) redirect("/dashboard");

  const header = {
    title: t("Referrals"),
    description: t("Referral program: settings, switch and the referral inbox for all businesses."),
  };
  if (!programa.ok || !bandeja.ok) {
    // 404: no hay negocio vendedor configurado. La API ya explica la causa.
    const sinVendedor = [programa, bandeja].find((r) => !r.ok && r.status === 404);
    return (
      <div className="flex flex-col gap-6">
        <PageHeader {...header} />
        <ErrorDeCarga
          titulo={t("We couldn't load the referrals")}
          descripcion={sinVendedor && !sinVendedor.ok ? sinVendedor.error : undefined}
          detalle={!programa.ok ? programa.error : !bandeja.ok ? bandeja.error : undefined}
        />
      </div>
    );
  }

  const { items, next_cursor } = bandeja.data;
  const estado = estadoValido(sp.estado);
  const negocio = esUuid(sp.tenant_id) ? sp.tenant_id : undefined;
  const nombreDelNegocio = negocio ? items.find((f) => f.referidor_id === negocio)?.referidor_nombre : undefined;

  const columns: Column<ReferidoFila>[] = [
    {
      key: "referidor",
      header: t("Referrer"),
      cell: (f) => (
        <Link href={enlaceDeBandeja(sp, { tenant_id: f.referidor_id })} className="text-link hover:underline" title={t("View only this business's referrals")}>
          {f.referidor_nombre}
        </Link>
      ),
    },
    {
      key: "referido",
      header: t("Referred"),
      cell: (f) => (
        <div className="flex flex-col">
          <span className="font-medium text-headline">{f.referido_nombre}</span>
          <span className="text-xs text-text-soft">{viaLegible(f.via)}</span>
        </div>
      ),
    },
    {
      key: "estado",
      header: t("Status"),
      cell: (f) => (
        <div className="flex flex-col items-start gap-1">
          <StatusBadge value={f.estado} map={REFERIDO_STATUS} />
          {f.motivo_codigo && <span className="text-xs text-text-soft">{motivoLegible(f.motivo_codigo)}</span>}
          {f.pago_revertido && (
            <Badge variant="danger" icon={<AlertTriangle className="h-3 w-3" aria-hidden />}>
              {t("Payment reversed: resolve manually")}
            </Badge>
          )}
        </div>
      ),
    },
    { key: "plan", header: "Plan", cell: (f) => <span className="text-body">{f.plan_id ?? "—"}</span> },
    {
      key: "recompensa",
      header: t("Reward (cr)"),
      align: "right",
      cell: (f) => (
        <div className="flex flex-col items-end tabular-nums text-body">
          <span>{t("Referrer {cr}", { cr: cr(f.recompensa_referidor) })}</span>
          <span className="text-xs text-text-soft">{t("Referred {cr}", { cr: cr(f.recompensa_referido) })}</span>
        </div>
      ),
    },
    { key: "fecha", header: t("Date"), cell: (f) => <span className="whitespace-nowrap text-text-soft">{fechaDeFila(f, zona)}</span> },
    {
      key: "accion",
      header: <span className="sr-only">{t("Actions")}</span>,
      align: "right",
      cell: (f) => (puedeAnular(f) ? <AnularReferido id={f.id} referido={f.referido_nombre} referidor={f.referidor_nombre} /> : null),
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader {...header} actions={<InterruptorDelPrograma activo={programa.data.activo} />} />

      <FormularioDelPrograma key={programa.data.version} programa={programa.data} />

      <section aria-labelledby="bandeja-referidos" className="flex flex-col gap-4">
        <h2 id="bandeja-referidos" className="font-display text-sh-block text-headline">
          {t("Referral inbox")}
        </h2>
        <div className="flex flex-wrap items-center gap-3">
          <div className="overflow-x-auto max-sm:-mx-4 max-sm:w-[calc(100%+2rem)] max-sm:px-4">
            <SegmentedControl
              label={t("Referral status")}
              value={estado ?? ""}
              options={[
                { value: "", label: t("All"), href: enlaceDeBandeja(sp, { estado: undefined }) },
                ...ESTADOS_DE_REFERIDO.map((e) => ({ value: e, label: REFERIDO_FILTRO[e], href: enlaceDeBandeja(sp, { estado: e }) })),
              ]}
              className="w-max"
            />
          </div>
          {negocio && (
            <Badge variant="accent" className="gap-1">
              {t("Referrer: {nombreDelNegocio}", { nombreDelNegocio: nombreDelNegocio ?? t("selected") })}
              <Link href={enlaceDeBandeja(sp, { tenant_id: undefined })} aria-label={t("Remove the referrer filter")} className="-mr-1 rounded-sm p-0.5 hover:bg-focus/10">
                <X className="h-3.5 w-3.5" aria-hidden />
              </Link>
            </Badge>
          )}
        </div>
        {items.length === 0 ? (
          <div className="rounded-lg border border-border-soft bg-surface">
            <EmptyState
              title={sp.cursor ? t("No more referrals") : t("No referrals with these filters")}
              description={sp.cursor ? t("You've seen all of them for this search.") : t("When a business joins with a referral code, it will appear here.")}
            />
          </div>
        ) : (
          <TablaResponsiva
            etiqueta={t("Referrals from all businesses")}
            caption={t("Referrals from all businesses, from newest to oldest")}
            columns={columns}
            rows={items}
            getRowKey={(f) => f.id}
            filaCelular={(f) => ({
              titulo: f.referido_nombre,
              detalle: t("Referred by {referidor_nombre} · {fechaDeFila}", { referidor_nombre: f.referidor_nombre, fechaDeFila: fechaDeFila(f, zona) }),
              fin: <StatusBadge value={f.estado} map={REFERIDO_STATUS} />,
              accion: puedeAnular(f) ? <AnularReferido id={f.id} referido={f.referido_nombre} referidor={f.referidor_nombre} /> : undefined,
            })}
          />
        )}
        {(next_cursor || sp.cursor) && (
          <div className="flex flex-wrap justify-end gap-2">
            {sp.cursor && (
              <Button asChild variant="outline" size="sm">
                <Link href={enlaceDeBandeja(sp, { cursor: undefined })}>{t("Back to the newest")}</Link>
              </Button>
            )}
            {next_cursor && (
              <Button asChild variant="outline" size="sm">
                <Link href={enlaceDeBandeja(sp, { cursor: next_cursor })}>{t("Older")}</Link>
              </Button>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
