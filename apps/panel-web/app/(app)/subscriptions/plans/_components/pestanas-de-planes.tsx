import { TabLinks } from "@/components/ui/tab-links";
import { t } from "@/lib/i18n";

/** Planes y Promociones (HU-SUB-34): dos pestañas de la misma sección que cambian de ruta. */
export function PestanasDePlanes({ actual }: { actual: "planes" | "promociones" }) {
  return (
    <TabLinks
      label={t("Plans and promotions")}
      current={actual === "planes" ? "/subscriptions/plans" : "/subscriptions/plans/promotions"}
      items={[
        { href: "/subscriptions/plans", label: t("Plans") },
        { href: "/subscriptions/plans/promotions", label: t("Promotions") },
      ]}
    />
  );
}
