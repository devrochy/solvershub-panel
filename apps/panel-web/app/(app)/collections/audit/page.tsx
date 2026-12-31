import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { TablaResponsiva } from "@/components/domain/tabla-responsiva";
import { StatusBadge, estadoLegible } from "@/components/domain/status-badge";
import { ListPage } from "@/components/templates/list-page";
import { type Column } from "@/components/ui/data-table";
import { apiFetch, getBusinessTimezone } from "@/lib/api/server";
import { OPERACION_STATUS, cambiosDeAuditoria, entidadLegible, fechaHoraDeApi } from "@/lib/cobranza/presentacion";
import { FiltrosAuditoria, type FiltrosDeAuditoria } from "./_components/filtros-auditoria";
import { t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Audit log") };
}

type AuditRow = {
  fecha: string;
  entidad: string;
  entidad_id: string;
  operacion: string;
  antes: Record<string, unknown> | null;
  despues: Record<string, unknown> | null;
  actor: string;
  motivo: string;
};

type AuditLog = { entidades: string[]; operaciones: string[]; filas: AuditRow[] };

function etiquetaDeOperacion(operacion: string): string {
  return OPERACION_STATUS[operacion]?.label ?? estadoLegible(operacion);
}

export default async function AuditoriaPage({
  searchParams,
}: {
  searchParams: Promise<FiltrosDeAuditoria>;
}) {
  const sp = await searchParams;
  const qs = new URLSearchParams();
  for (const key of ["entidad", "operacion", "desde", "hasta"] as const) {
    const valor = sp[key];
    if (valor) qs.set(key, valor);
  }
  const [res, zona] = await Promise.all([
    apiFetch<AuditLog>(`/pack/cobranza/audit${qs.size ? `?${qs}` : ""}`),
    getBusinessTimezone(),
  ]);
  const header = {
    title: t("Audit log"),
    description: t("Changes to installments, partial payments, payments, promises and loans (up to 200)."),
    helpSection: "cobranza",
  };
  if (!res.ok) {
    return (
      <ListPage header={header}>
        <ErrorDeCarga titulo={t("Couldn't load the audit log")} detalle={res.error} />
      </ListPage>
    );
  }
  const { entidades, operaciones, filas } = res.data;

  const columns: Column<AuditRow>[] = [
    { key: "fecha", header: t("Date"), cell: (r) => <span className="whitespace-nowrap text-body">{fechaHoraDeApi(r.fecha, zona)}</span> },
    { key: "entidad", header: t("What changed"), cell: (r) => <span className="font-medium text-headline">{entidadLegible(r.entidad)}</span> },
    { key: "operacion", header: t("Operations"), cell: (r) => <StatusBadge value={r.operacion} map={OPERACION_STATUS} /> },
    {
      key: "cambios",
      header: t("Changes"),
      className: "w-full",
      cell: (r) => (
        <ul className="flex flex-col gap-0.5 text-body">
          {cambiosDeAuditoria(r.antes, r.despues).map((cambio) => (
            <li key={cambio}>{cambio}</li>
          ))}
        </ul>
      ),
    },
    { key: "actor", header: t("Who"), cell: (r) => <span className="text-body">{estadoLegible(r.actor)}</span> },
    { key: "motivo", header: t("Reason"), cell: (r) => <span className="text-body">{r.motivo || "—"}</span> },
  ];

  return (
    <ListPage
      header={header}
      filters={
        <FiltrosAuditoria
          sp={sp}
          entidades={entidades.map((valor) => ({ valor, etiqueta: entidadLegible(valor) }))}
          operaciones={operaciones.map((valor) => ({ valor, etiqueta: etiquetaDeOperacion(valor) }))}
        />
      }
    >
      <TablaResponsiva
        etiqueta={t("Audited activity")}
        columns={columns}
        rows={filas}
        getRowKey={(r, i) => `${r.fecha}-${r.entidad_id}-${i}`}
        emptyTitle={t("No activity")}
        emptyDescription={t("Audited portfolio changes will appear here.")}
        filaCelular={(r) => ({
          titulo: `${entidadLegible(r.entidad)} · ${etiquetaDeOperacion(r.operacion)}`,
          detalle: [cambiosDeAuditoria(r.antes, r.despues).join(" · "), `${estadoLegible(r.actor)}, ${fechaHoraDeApi(r.fecha, zona)}`].filter(Boolean).join(" · "),
        })}
      />
    </ListPage>
  );
}
