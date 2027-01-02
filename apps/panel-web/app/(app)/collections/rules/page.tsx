import { RulesForm } from "@/app/(app)/collections/rules/_components/rules-form";
import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { ListPage } from "@/components/templates/list-page";
import { apiFetch } from "@/lib/api/server";
import { puedeEscribirCobranza } from "@/lib/cobranza/permisos";
import { t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Negotiation rules") };
}

type Rules = {
  max_dias_prorroga: number;
  min_abono_pct: number;
  max_reprogramaciones: number;
  umbral_saldo_autonomo: number;
};

export default async function RulesPage() {
  const [res, puedeEditar] = await Promise.all([apiFetch<Rules>("/pack/cobranza/rules"), puedeEscribirCobranza("reglas")]);
  const header = {
    title: t("Negotiation rules"),
    description: t("The limits the agent respects when negotiating extensions, partial payments and reschedules."),
    helpSection: "cobranza",
  };
  if (!res.ok) {
    return (
      <ListPage header={header}>
        <ErrorDeCarga titulo={t("Couldn't load the rules")} detalle={res.error} />
      </ListPage>
    );
  }

  return (
    <ListPage header={header}>
      <div className="max-w-2xl">
        <RulesForm rules={res.data} puedeEditar={puedeEditar} />
      </div>
    </ListPage>
  );
}
