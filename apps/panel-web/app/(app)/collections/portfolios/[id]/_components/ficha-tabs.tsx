"use client";

import { usePathname } from "next/navigation";

import { TabLinks } from "@/components/ui/tab-links";
import { t } from "@/lib/i18n";

/** Pestañas de la ficha de cartera (rutas hijas); la más específica es la actual. */
export function FichaTabs({ carteraId }: { carteraId: string }) {
  const pathname = usePathname();
  const base = `/collections/portfolios/${carteraId}`;
  const items = [
    { href: base, label: t("Overview") },
    { href: `${base}/customers`, label: t("Customers") },
    { href: `${base}/cash`, label: t("Cash register") },
    { href: `${base}/route`, label: t("Day's route") },
    { href: `${base}/notes`, label: t("Notes") },
  ];
  const actual =
    items
      .filter((i) => pathname === i.href || pathname.startsWith(`${i.href}/`))
      .sort((a, b) => b.href.length - a.href.length)[0]?.href ?? base;
  return <TabLinks label={t("Portfolio sections")} items={items} current={actual} />;
}
