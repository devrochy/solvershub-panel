import type { OpcionSegmentada } from "@/components/ui/segmented-control";
import { queryDeReportes } from "@/lib/feedback";
import { t } from "@/lib/i18n";

/** «Míos · Del negocio» (solo el propietario): conserva el filtro de estado. */
export function opcionesDeAlcance(estado: string | null): OpcionSegmentada[] {
  return [
    { value: "mios", label: t("Mine"), href: `/reports${queryDeReportes({ estado })}` },
    { value: "negocio", label: t("Business||del"), href: `/reports${queryDeReportes({ alcance: "negocio", estado })}` },
  ];
}

/** Todos y cada estado (cinco opciones): conserva el alcance. */
export function opcionesDeEstado(alcance: string): OpcionSegmentada[] {
  const ruta = (estado: string | null) => `/reports${queryDeReportes({ alcance, estado })}`;
  return [
    { value: "todos", label: t("All"), href: ruta(null) },
    { value: "recibido", label: t("Received||recibidos"), href: ruta("recibido") },
    { value: "en_revision", label: t("In review"), href: ruta("en_revision") },
    { value: "aprobado", label: t("Approved||aprobados"), href: ruta("aprobado") },
    { value: "rechazado", label: t("Rejected||rechazados"), href: ruta("rechazado") },
  ];
}
