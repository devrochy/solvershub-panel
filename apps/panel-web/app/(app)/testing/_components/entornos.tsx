import { SegmentedControl } from "@/components/ui/segmented-control";
import { t } from "@/lib/i18n";

/** Test o Producción (PRU-01): las dos listas de verificación en una sola pestaña, «Entornos». */
export function EntornoDeLaLista({ actual }: { actual: "test" | "prod" }) {
  return (
    <SegmentedControl
      label={t("Surroundings")}
      value={actual}
      className="self-start"
      options={[
        { value: "test", label: t("Test||test"), href: "/testing/settings" },
        { value: "prod", label: t("Production"), href: "/testing/production" },
      ]}
    />
  );
}
