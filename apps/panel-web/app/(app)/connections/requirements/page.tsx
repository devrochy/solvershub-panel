import { ChecklistMeta } from "@/components/domain/checklist-meta";
import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { PageHeader } from "@/components/ui/page-header";
import { apiFetch } from "@/lib/api/server";
import { t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Meta requirements") };
}

type Checklist = {
  steps: { key: string; label: string; link: string; done: boolean; notes: string }[];
  checks: { key: string; ok: boolean; detail: string | null }[];
  meta_configured: boolean;
};

export default async function RequisitosPage() {
  const res = await apiFetch<Checklist>("/admin/meta/checklist/requirements");
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t("Meta requirements")}
        description={t("What Meta asks for before serving real customers on WhatsApp. Check off each step when you finish it.")}
      />
      {res.ok ? (
        <ChecklistMeta checks={res.data.checks} steps={res.data.steps} />
      ) : (
        <ErrorDeCarga titulo={t("Couldn't load the requirements")} detalle={res.error} />
      )}
    </div>
  );
}
