import Link from "next/link";

import { AddNumberDialog } from "@/app/(app)/connections/_components/meta/numbers/add-number-dialog";
import { MenuNumero } from "@/app/(app)/connections/_components/meta/numbers/number-actions";
import { SeccionFicha } from "@/app/(app)/connections/_components/seccion-ficha";
import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { TablaResponsiva } from "@/components/domain/tabla-responsiva";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { type Column } from "@/components/ui/data-table";
import { apiFetch } from "@/lib/api/server";
import { fichaDePestana } from "@/lib/conexion-ficha-servidor";
import { estadoNumeroMetaLabel } from "@/lib/labels";
import { t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Numbers") };
}

type PhoneNumberItem = {
  id: string;
  phone_number_id: string;
  display_phone_number: string | null;
  verified_name: string | null;
  status: string;
  registered: boolean;
};

/** Un número sin registrar no envía ni recibe: eso pesa más que su estado en Meta. */
function estadoDelNumero(n: PhoneNumberItem): { label: string; tono: "success" | "warning" | "neutral" } {
  if (!n.registered) return { label: t("Needs registering"), tono: "warning" };
  if (n.status === "CONNECTED") return { label: estadoNumeroMetaLabel(n.status), tono: "success" };
  return { label: estadoNumeroMetaLabel(n.status), tono: n.status === "PENDING" ? "warning" : "neutral" };
}

/**
 * Números de la cuenta de WhatsApp Business (rediseñada en CON-13): el número, el nombre que ven
 * los clientes y un solo estado en palabras; verificar y registrar van en el menú de la fila. El
 * identificador de Meta no se muestra.
 */
export default async function NumbersPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ficha = await fichaDePestana(id, "numeros");
  const connectionId = ficha?.conexion.meta_connection_id;
  if (!connectionId) return null;
  const puedeEditar = ficha.consola.can_edit;
  const res = await apiFetch<{ numbers: PhoneNumberItem[]; sync_error: string | null }>(
    `/admin/meta/connections/${connectionId}/numbers`,
  );
  if (!res.ok) {
    return (
      <SeccionFicha titulo={t("Numbers")}>
        <ErrorDeCarga titulo={t("Couldn't load the numbers")} detalle={res.error} />
      </SeccionFicha>
    );
  }
  const { numbers, sync_error } = res.data;
  const etiqueta = (n: PhoneNumberItem) => n.display_phone_number ?? t("Number not shown");
  const menu = (n: PhoneNumberItem) =>
    puedeEditar ? (
      <MenuNumero connectionId={connectionId} phoneNumberId={n.phone_number_id} label={etiqueta(n)} registrado={n.registered} />
    ) : null;

  const columns: Column<PhoneNumberItem>[] = [
    { key: "numero", header: t("Number"), cell: (n) => <span className="font-medium tabular-nums text-headline">{etiqueta(n)}</span> },
    { key: "nombre", header: t("Name your customers see"), cell: (n) => <span className="text-body">{n.verified_name ?? "—"}</span> },
    {
      key: "estado",
      header: t("Status"),
      cell: (n) => {
        const e = estadoDelNumero(n);
        return <Badge variant={e.tono}>{e.label}</Badge>;
      },
    },
    { key: "acciones", header: <span className="sr-only">{t("Actions")}</span>, align: "right", className: "w-10", cell: menu },
  ];

  return (
    <SeccionFicha
      titulo={t("Numbers")}
      descripcion={t("The numbers on your WhatsApp Business account. Each one is verified with a Meta code and registered to send and receive.")}
      acciones={
        <>
          <Button asChild variant="ghost">
            <Link href={`/connections/${id}/numbers/business`}>{t("All numbers in Meta")}</Link>
          </Button>
          {puedeEditar && <AddNumberDialog connectionId={connectionId} />}
        </>
      }
    >
      {sync_error && (
        <p role="status" className="rounded-md border border-status-warning-border bg-status-warning-bg px-4 py-3 text-sm text-headline">
          {t("Meta replied with a warning while reading the numbers: {sync_error}", { sync_error })}
        </p>
      )}

      <TablaResponsiva
        etiqueta={t("WhatsApp numbers")}
        columns={columns}
        rows={numbers}
        getRowKey={(n) => n.id}
        emptyTitle={t("No numbers yet")}
        emptyDescription={t("Add the first one so your agent can serve on WhatsApp.")}
        filaCelular={(n) => ({
          titulo: etiqueta(n),
          detalle: `${estadoDelNumero(n).label}${n.verified_name ? ` · ${n.verified_name}` : ""}`,
          accion: menu(n),
        })}
      />
    </SeccionFicha>
  );
}
