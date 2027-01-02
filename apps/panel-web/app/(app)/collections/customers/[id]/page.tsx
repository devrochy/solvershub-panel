import { notFound, redirect } from "next/navigation";

import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { PageHeader } from "@/components/ui/page-header";
import { apiFetch } from "@/lib/api/server";
import { t } from "@/lib/i18n";

/**
 * El cliente cuelga de su cartera: la ficha vive en `/cobranza/carteras/<cartera>/clientes/<cliente>`.
 * Los enlaces viejos (paleta, notificaciones, favoritos) llegan a ella.
 */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const res = await apiFetch<{ cliente: { id: string; cartera_id: string } }>(`/pack/cobranza/clients/${id}`);
  if (!res.ok) {
    if (res.status === 404) notFound();
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title={t("Customer")} tabs={false} />
        <ErrorDeCarga titulo={t("Couldn't load the customer")} detalle={res.error} />
      </div>
    );
  }
  redirect(`/collections/portfolios/${res.data.cliente.cartera_id}/customers/${res.data.cliente.id}`);
}
