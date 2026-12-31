import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { ListPage } from "@/components/templates/list-page";
import { KpiTile } from "@/components/ui/kpi-tile";
import { apiFetch } from "@/lib/api/server";
import { formatNumber } from "@/lib/format";
import { t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Agent activity") };
}

type Monitoring = {
  conversaciones: number;
  escalaciones: number;
  promesas_pendientes: number;
  promesas_cumplidas: number;
  promesas_incumplidas: number;
};

export default async function MonitoreoPage() {
  const res = await apiFetch<Monitoring>("/pack/cobranza/monitoring");
  const header = { title: t("Agent activity"), description: t("What the agent handled and how promises to pay are going."), helpSection: "cobranza" };
  if (!res.ok) {
    return (
      <ListPage header={header}>
        <ErrorDeCarga titulo={t("Couldn't load the agent's activity")} detalle={res.error} />
      </ListPage>
    );
  }
  const m = res.data;

  return (
    <ListPage header={header}>
      <section aria-label={t("Conversations")} className="grid gap-4 sm:grid-cols-2">
        <KpiTile label={t("Conversations")} value={formatNumber(m.conversaciones)} href="/conversations" />
        <KpiTile
          label={t("Escalations")}
          value={formatNumber(m.escalaciones)}
          tone={m.escalaciones > 0 ? "warning" : "default"}
          href="/escalations?estado=pendiente"
        />
      </section>
      <section aria-labelledby="promesas" className="flex flex-col gap-3">
        <h2 id="promesas" className="font-display text-sh-block text-headline">
          {t("Promises to pay")}
        </h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <KpiTile label={t("Pending||pendientes")} value={formatNumber(m.promesas_pendientes)} href="/collections/promises" />
          <KpiTile label={t("Kept||cumplidas")} value={formatNumber(m.promesas_cumplidas)} tone="success" href="/collections/promises?estado=cumplida" />
          <KpiTile
            label={t("Broken||incumplidas")}
            value={formatNumber(m.promesas_incumplidas)}
            tone={m.promesas_incumplidas > 0 ? "danger" : "default"}
            href="/collections/promises?estado=incumplida"
          />
        </div>
      </section>
    </ListPage>
  );
}
