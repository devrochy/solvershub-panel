import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { TablaResponsiva } from "@/components/domain/tabla-responsiva";
import { ListPage } from "@/components/templates/list-page";
import { type Column } from "@/components/ui/data-table";
import { apiFetch, getBusinessTimezone } from "@/lib/api/server";
import { metodoDePago } from "@/lib/cobranza/presentacion";
import { formatCop, formatDateTime } from "@/lib/format";
import { t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Customer payments") };
}

type Payment = {
  id: string;
  cliente: string;
  valor: number;
  metodo_pago: string;
  registrado_por: string | null;
  fecha_hora: string;
};

export default async function CobrosPage() {
  const [res, zona] = await Promise.all([
    apiFetch<Payment[]>("/pack/cobranza/payments"),
    getBusinessTimezone(),
  ]);
  const header = { title: t("Customer payments"), description: t("Latest payments recorded by collectors (up to 100)."), helpSection: "cobranza" };
  if (!res.ok) {
    return (
      <ListPage header={header}>
        <ErrorDeCarga titulo={t("Couldn't load the payments")} detalle={res.error} />
      </ListPage>
    );
  }

  const columns: Column<Payment>[] = [
    { key: "cliente", header: t("Customer"), cell: (p) => <span className="font-medium text-headline">{p.cliente}</span> },
    { key: "fecha", header: t("Date"), cell: (p) => <span className="whitespace-nowrap text-body">{formatDateTime(p.fecha_hora, zona)}</span> },
    { key: "metodo", header: t("Method"), cell: (p) => <span className="text-body">{metodoDePago(p.metodo_pago)}</span> },
    { key: "registrado", header: t("Recorded by"), cell: (p) => <span className="text-body">{p.registrado_por ?? "—"}</span> },
    { key: "valor", header: t("Value"), align: "right", cell: (p) => formatCop(p.valor) },
  ];

  return (
    <ListPage header={header}>
      <TablaResponsiva
        etiqueta={t("Payments")}
        columns={columns}
        rows={res.data}
        getRowKey={(p) => p.id}
        emptyTitle={t("No collections recorded")}
        emptyDescription={t("Payments from the field app and the agent will appear here.")}
        filaCelular={(p) => ({
          titulo: p.cliente,
          detalle: `${formatDateTime(p.fecha_hora, zona)} · ${metodoDePago(p.metodo_pago)}`,
          fin: formatCop(p.valor),
        })}
      />
    </ListPage>
  );
}
