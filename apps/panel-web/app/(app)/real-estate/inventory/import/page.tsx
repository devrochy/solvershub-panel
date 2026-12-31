import { PageHeader } from "@/components/ui/page-header";
import { Importador } from "@/app/(app)/real-estate/inventory/import/importador";
import { t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Import properties") };
}

export default function ImportarInmueblesPage() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t("Import properties")}
        description={t("Upload the Excel or CSV file you already have. First you see what would happen; nothing is saved until you confirm.")}
        breadcrumbs={[{ label: t("Real estate") }, { label: t("Inventory"), href: "/real-estate/inventory" }, { label: t("Import") }]}
      />
      <Importador />
    </div>
  );
}
