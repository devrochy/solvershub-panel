import { EscalacionFilters, MotivoBadge } from "@/components/domain/escalacion";
import { ESCALATION_STATUS, StatusBadge } from "@/components/domain/status-badge";
import { ListPage } from "@/components/templates/list-page";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Pagination } from "@/components/ui/pagination";
import { apiFetch, getBusinessTimezone } from "@/lib/api/server";
import type { EscalationPage } from "@/lib/api/types";
import { nombreDelChat } from "@/lib/conversaciones/nombre";
import { formatDateTime } from "@/lib/format";
import { t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Escalations") };
}

type EscalationRow = EscalationPage["items"][number];

export default async function EscalationsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; reason_code?: string; estado?: string }>;
}) {
  const sp = await searchParams;
  const qs = new URLSearchParams();
  if (sp.reason_code) qs.set("reason_code", sp.reason_code);
  if (sp.estado) qs.set("estado", sp.estado);
  if (sp.page) qs.set("page", sp.page);
  const [res, zona] = await Promise.all([
    apiFetch<EscalationPage>(`/admin/escalations${qs.size ? `?${qs.toString()}` : ""}`),
    getBusinessTimezone(),
  ]);
  const { items, page, has_more, total } = res.ok
    ? res.data
    : { items: [], page: 1, has_more: false, total: 0 };

  const columns: Column<EscalationRow>[] = [
    {
      key: "cliente",
      header: t("Customer"),
      cell: (esc) => <span className="whitespace-nowrap font-medium">{nombreDelChat(esc)}</span>,
    },
    {
      key: "motivo",
      header: t("Reason"),
      cell: (esc) => <MotivoBadge esc={esc} />,
    },
    {
      key: "resumen",
      header: t("Overview"),
      // `w-full max-w-0`: toma solo el ancho que sobra, así el chevron nunca queda fuera de vista.
      className: "w-full max-w-0",
      cell: (esc) => (
        <span className="block min-w-48 truncate text-body" title={esc.summary ?? undefined}>
          {esc.summary || "—"}
        </span>
      ),
    },
    {
      key: "estado",
      header: t("Status"),
      cell: (esc) => <StatusBadge value={esc.status} map={ESCALATION_STATUS} />,
    },
    {
      key: "fecha",
      header: t("Date"),
      cell: (esc) => <span className="whitespace-nowrap text-body tabular-nums">{formatDateTime(esc.created_at, zona)}</span>,
    },
  ];

  return (
    <ListPage
      header={{
        title: t("Conversations"),
        description: t("Conversations the agent handed off to a person."),
        helpSection: "escalations",
        densidad: "compacta",
        breadcrumbs: [{ label: t("Operations") }, { label: t("Conversations") }],
      }}
      filters={<EscalacionFilters motivo={sp.reason_code} estado={sp.estado} />}
    >
      <DataTable
        columns={columns}
        rows={items}
        getRowKey={(esc, index) => `${esc.conversation_id}-${index}`}
        emptyTitle={
          sp.reason_code || sp.estado ? t("No escalations with these filters") : t("No escalations")
        }
        emptyDescription={
          sp.reason_code || sp.estado
            ? t("Try another filter or remove the filters.")
            : t("When the agent hands off a conversation, it will appear here.")
        }
        error={res.ok ? null : t("Couldn't load the escalations: {error}", { error: res.error })}
        caption={t("Escalations")}
        serverPaginated
        getRowHref={(esc) => `/conversations?c=${esc.conversation_id}`}
        getRowLabel={(esc) => t("Open the chat with {nombreDelChat}", { nombreDelChat: nombreDelChat(esc) })}
      />

      {res.ok && (
        <Pagination
          page={page}
          hasMore={has_more}
          total={total}
          label={t("escalations")} singular={t("escalation")}
          makeHref={(target) => {
            const destino = new URLSearchParams(qs);
            destino.set("page", String(target));
            return `/escalations?${destino.toString()}`;
          }}
        />
      )}
    </ListPage>
  );
}
