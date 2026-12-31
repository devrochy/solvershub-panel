import { localizedList, t } from "@/lib/i18n";

/**
 * Recorrido guiado del panel (HU-SH-06; D-SPEC-12-1 = A: tour propio, liviano, con los
 * componentes del panel). Cinco pasos que señalan dónde se resuelve cada primer paso.
 *
 * `objetivo` es el valor de `data-tour` del elemento que se resalta (la tarjeta de primeros
 * pasos o un enlace del menú, que lleva su `href`). Si no está visible (sin permiso, en el
 * celular), el paso se lee igual: el texto no depende del resaltado.
 */

export interface PasoDelTour {
  id: string;
  titulo: string;
  texto: string;
  objetivo: string | null;
}

export const PASOS_DEL_TOUR: readonly PasoDelTour[] = localizedList(() => [
  {
    id: "primeros-pasos",
    titulo: t("Your first steps"),
    texto:
      t("Here you see what's left to get your assistant ready. Each step is checked off on its own when you complete it."),
    objetivo: "primeros-pasos",
  },
  {
    id: "conexiones",
    titulo: t("Connect your WhatsApp"),
    texto: t("In Connections you link your business's WhatsApp: your assistant serves your customers there."),
    objetivo: "/connections",
  },
  {
    id: "habilidades",
    titulo: t("What your assistant can do"),
    texto: t("In Settings › Skills you turn on and set up what it does: sell, book or collect."),
    objetivo: "/settings",
  },
  {
    id: "probar",
    titulo: t("Test it before opening it"),
    texto:
      t("In Agents › Test assistant you chat with it as if you were a customer, without sending anything on WhatsApp."),
    objetivo: "/agents",
  },
  {
    id: "conversaciones",
    titulo: t("Step in when needed"),
    texto:
      t("In Conversations you see every chat and can take over. If a section isn't clear, tap the info icon next to the title."),
    objetivo: "/conversations",
  },
]);

export type FinDelTour = "completado" | "saltado";

/** Índice siguiente; null al pasar del último (el recorrido termina). */
export function pasoSiguiente(actual: number, total: number): number | null {
  return actual + 1 < total ? actual + 1 : null;
}

export function pasoAnterior(actual: number): number {
  return Math.max(0, actual - 1);
}

/** Texto para el lector de pantalla al cambiar de paso. */
export function anuncioDelPaso(indice: number, total: number, titulo: string): string {
  return t("Step {indice} of {total}: {titulo}", { indice: indice + 1, total, titulo });
}
