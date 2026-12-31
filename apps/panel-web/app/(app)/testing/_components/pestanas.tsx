"use client";

import { usePathname } from "next/navigation";

import { TabLinks } from "@/components/ui/tab-links";

// PRU-01: Configurar test y Paso a producción son la misma lista por entorno: una pestaña, «Entornos».
const PESTANAS = [
  { href: "/testing", label: "Ejecutar" },
  { href: "/testing/data", label: "Datos" },
  { href: "/testing/reports", label: "Informes" },
  { href: "/testing/cycles", label: "Ciclos" },
  { href: "/testing/settings", label: "Entornos" },
];

export function PestanasDePruebas({ esMaster }: { esMaster: boolean }) {
  const pathname = usePathname();
  const items = esMaster ? [...PESTANAS, { href: "/testing/testers", label: "Testers" }] : PESTANAS;
  // Un informe (`/pruebas/informes/<id>`) marca Informes y Producción marca Entornos.
  const ruta = pathname.startsWith("/testing/production") ? "/testing/settings" : pathname;
  const actual =
    [...items].sort((a, b) => b.href.length - a.href.length).find((i) => ruta === i.href || ruta.startsWith(`${i.href}/`))
      ?.href ?? "/testing";
  return <TabLinks label="Secciones de Pruebas" items={items} current={actual} />;
}
