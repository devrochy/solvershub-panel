"use client";

import { usePathname } from "next/navigation";

import { TabLinks } from "@/components/ui/tab-links";
import { localizedList, t } from "@/lib/i18n";

// PRU-01: Configurar test y Paso a producción son la misma lista por entorno: una pestaña, «Entornos».
const PESTANAS = localizedList(() => [
  { href: "/testing", label: t("Run") },
  { href: "/testing/data", label: t("Details") },
  { href: "/testing/reports", label: t("Reports||informes") },
  { href: "/testing/cycles", label: t("Cycles") },
  { href: "/testing/settings", label: t("Environments") },
]);

export function PestanasDePruebas({ esMaster }: { esMaster: boolean }) {
  const pathname = usePathname();
  const items = esMaster ? [...PESTANAS, { href: "/testing/testers", label: "Testers" }] : PESTANAS;
  // Un informe (`/pruebas/informes/<id>`) marca Informes y Producción marca Entornos.
  const ruta = pathname.startsWith("/testing/production") ? "/testing/settings" : pathname;
  const actual =
    [...items].sort((a, b) => b.href.length - a.href.length).find((i) => ruta === i.href || ruta.startsWith(`${i.href}/`))
      ?.href ?? "/testing";
  return <TabLinks label={t("Testing sections")} items={items} current={actual} />;
}
