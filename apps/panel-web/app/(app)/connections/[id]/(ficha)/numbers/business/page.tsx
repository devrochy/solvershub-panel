import { SeccionFicha } from "@/app/(app)/connections/_components/seccion-ficha";
import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { TablaResponsiva } from "@/components/domain/tabla-responsiva";
import {
  ExportCsvButton,
  type BusinessNumberRow,
} from "@/app/(app)/connections/_components/meta/numbers/export-csv-button";
import { Badge } from "@/components/ui/badge";
import { type Column } from "@/components/ui/data-table";
import { apiFetch } from "@/lib/api/server";
import { fichaDePestana } from "@/lib/conexion-ficha-servidor";
import { calidadNumeroLabel, estadoNumeroMetaLabel, verificacionNumeroLabel } from "@/lib/labels";
import { t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Business numbers in Meta") };
}

type BusinessNumbersResponse = {
  business_id: string | null;
  business_name: string | null;
  numbers: BusinessNumberRow[];
  /** Números del portafolio que ya tiene otro negocio de la plataforma (no se muestran). */
  other_tenants_count: number;
  warnings: string[];
};

/**
 * Todos los números del portafolio de Meta (CON-13): Meta limita cuántos tiene un portafolio, y
 * esta lista ayuda a decidir cuál liberar. Los identificadores de Meta van en el CSV, no en la tabla.
 */
export default async function BusinessNumbersPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const ficha = await fichaDePestana(id, "numeros");
  const connectionId = ficha?.conexion.meta_connection_id;
  if (!connectionId) return null;
  const res = await apiFetch<BusinessNumbersResponse>(
    `/admin/meta/connections/${connectionId}/business-numbers`,
  );

  if (!res.ok) {
    return (
      <SeccionFicha titulo={t("All numbers in Meta")}>
        <ErrorDeCarga titulo={t("Couldn't read the portfolio numbers")} detalle={res.error} />
      </SeccionFicha>
    );
  }
  const { business_name, numbers, other_tenants_count, warnings } = res.data;
  const cuentas = new Set(numbers.map((n) => n.waba_id)).size;
  const tono = (n: BusinessNumberRow) => (n.status === "CONNECTED" ? "success" : n.status === "PENDING" ? "warning" : "neutral");

  const columns: Column<BusinessNumberRow>[] = [
    {
      key: "numero",
      header: t("Number"),
      cell: (n) => (
        <div className="flex flex-col">
          <span className="font-medium tabular-nums text-headline">{n.display_phone_number ?? t("Not shown")}</span>
          <span className="text-xs text-text-soft">{n.verified_name ?? t("Unnamed")}</span>
        </div>
      ),
    },
    {
      key: "cuenta",
      header: t("WhatsApp account"),
      cell: (n) => (
        <span className="flex flex-wrap items-center gap-2 text-body">
          {n.waba_name ?? t("Unnamed")}
          {n.in_this_connection && <Badge variant="accent">{t("In this connection")}</Badge>}
        </span>
      ),
    },
    { key: "estado", header: t("Status"), cell: (n) => <Badge variant={tono(n)}>{estadoNumeroMetaLabel(n.status)}</Badge> },
    {
      key: "verificacion",
      header: t("Verification"),
      className: "max-lg:hidden",
      cell: (n) => <span className="text-body">{verificacionNumeroLabel(n.code_verification_status)}</span>,
    },
    {
      key: "calidad",
      header: t("Quality"),
      info: t("How Meta rates the number based on how your customers respond."),
      className: "max-lg:hidden",
      cell: (n) => <span className="text-body">{calidadNumeroLabel(n.quality_rating)}</span>,
    },
  ];

  const resumen = [
    (numbers.length === 1 ? cuentas === 1 ? t("{length} number in {cuentas} WhatsApp account", { length: numbers.length, cuentas }) : t("{length} number in {cuentas} WhatsApp accounts", { length: numbers.length, cuentas }) : cuentas === 1 ? t("{length} numbers in {cuentas} WhatsApp account", { length: numbers.length, cuentas }) : t("{length} numbers in {cuentas} WhatsApp accounts", { length: numbers.length, cuentas })),
    business_name ? t("portfolio {business_name}", { business_name }) : null,
    other_tenants_count > 0 ? t("{other_tenants_count} more from other businesses, which aren't shown", { other_tenants_count }) : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <SeccionFicha
      titulo={t("All numbers in Meta")}
      descripcion={t("Meta limits numbers per portfolio, adding up all its accounts. If you've reached the limit, free one in WhatsApp Manager. {resumen}.", { resumen })}
      acciones={<ExportCsvButton rows={numbers} />}
    >
      {warnings.length > 0 && (
        <div role="status" className="flex flex-col gap-1 rounded-md border border-status-warning-border bg-status-warning-bg px-4 py-3 text-sm text-headline">
          {warnings.map((aviso) => (
            <p key={aviso}>{aviso}</p>
          ))}
        </div>
      )}

      <TablaResponsiva
        etiqueta={t("Portfolio numbers")}
        columns={columns}
        rows={numbers}
        getRowKey={(n) => n.phone_number_id}
        emptyTitle={t("Meta returned no numbers")}
        emptyDescription={t("The portfolio has no numbers or the access permission isn't enough to read them.")}
        filaCelular={(n) => ({
          titulo: n.display_phone_number ?? t("Not shown"),
          detalle: n.in_this_connection ? t("{estadoNumeroMetaLabel} · {waba_name} · In this connection", { estadoNumeroMetaLabel: estadoNumeroMetaLabel(n.status), waba_name: n.waba_name ?? t("Unnamed") }) : `${estadoNumeroMetaLabel(n.status)} · ${n.waba_name ?? t("Unnamed")}`,
        })}
      />
    </SeccionFicha>
  );
}
