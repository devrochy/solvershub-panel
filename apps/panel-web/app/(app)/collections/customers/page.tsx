import Link from "next/link";
import { Plus } from "lucide-react";

import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { ListPage } from "@/components/templates/list-page";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/api/server";
import { puedeEscribirCobranza } from "@/lib/cobranza/permisos";
import { ClientFormDialog, type CarteraOpcion, type Cliente } from "./_components/client-dialog";
import { FiltrosClientes } from "./_components/filtros-clientes";
import { TablaDeClientes } from "./_components/tabla-de-clientes";
import { t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Customers") };
}

export default async function ClientesPage({
  searchParams,
}: {
  searchParams: Promise<{ cartera?: string; q?: string }>;
}) {
  const sp = await searchParams;
  const qs = new URLSearchParams();
  if (sp.cartera) qs.set("cartera_id", sp.cartera);
  if (sp.q) qs.set("q", sp.q);

  const [res, carterasRes, puedeEditar, puedeCrearCartera] = await Promise.all([
    apiFetch<Cliente[]>(`/pack/cobranza/clients${qs.size ? `?${qs}` : ""}`),
    apiFetch<CarteraOpcion[]>("/pack/cobranza/portfolios"),
    puedeEscribirCobranza("clientes"),
    puedeEscribirCobranza("carteras"),
  ]);
  const carteras = carterasRes.ok ? carterasRes.data : [];
  const header = {
    title: t("Customers"),
    helpSection: "cobranza",
    actions:
      !puedeEditar ? undefined : carteras.length > 0 ? (
        <ClientFormDialog
          carteras={carteras}
          trigger={
            <Button variant="accent">
              <Plus className="h-4 w-4" aria-hidden /> {t("New customer")}
            </Button>
          }
        />
      ) : !puedeCrearCartera ? undefined : (
        <Button asChild variant="outline">
          <Link href="/collections/portfolios">{t("Create a portfolio first")}</Link>
        </Button>
      ),
  };
  if (!res.ok) {
    return (
      <ListPage header={header}>
        <ErrorDeCarga titulo={t("Couldn't load the customers")} detalle={res.error} />
      </ListPage>
    );
  }

  return (
    <ListPage header={header} filters={<FiltrosClientes carteras={carteras} cartera={sp.cartera} q={sp.q} />}>
      <TablaDeClientes
        clientes={res.data}
        carteras={carteras}
        conCartera
        puedeEditar={puedeEditar}
        emptyTitle={sp.cartera || sp.q ? t("No customers match these filters") : t("No customers")}
        emptyDescription={sp.cartera || sp.q ? t("Try another search or remove the filters.") : puedeEditar ? t("Create the first one with “New customer”.") : ""}
      />
    </ListPage>
  );
}
