import { TabLinks } from "@/components/ui/tab-links";

/** Planes y Promociones (HU-SUB-34): dos pestañas de la misma sección que cambian de ruta. */
export function PestanasDePlanes({ actual }: { actual: "planes" | "promociones" }) {
  return (
    <TabLinks
      label="Planes y promociones"
      current={actual === "planes" ? "/suscripciones/planes" : "/suscripciones/planes/promociones"}
      items={[
        { href: "/suscripciones/planes", label: "Planes" },
        { href: "/suscripciones/planes/promociones", label: "Promociones" },
      ]}
    />
  );
}
