/**
 * Checklist de producción real (HU-CONN-07): estado de una corrida y reparación de cada ítem.
 *
 * El backend guarda la última corrida con fecha; el panel la pide (`POST .../run`, responde al
 * instante) y consulta el GET mientras está en curso. Sirve igual para la conexión y para la
 * app de Meta de la plataforma.
 */
import type { ReadinessItem } from "@/lib/api/types";
import { enlaceSaludMeta } from "@/lib/conexion-ficha";
import { t } from "@/lib/i18n";

export type EstadoCorrida = "never" | "queued" | "running" | "done" | "failed";

export type CorridaResumen = {
  status: EstadoCorrida;
  ready?: boolean | null;
  items?: ReadinessItem[];
  error?: string | null;
};

/** Cada cuánto se consulta una corrida en curso y cuánto se espera como máximo. */
export const INTERVALO_MS = 2000;
export const ESPERA_MAXIMA_MS = 3 * 60 * 1000;

export function enCurso(status: EstadoCorrida | string | undefined): boolean {
  return status === "queued" || status === "running";
}

/** Texto y color del resumen de la corrida. */
export function resumenCorrida(corrida: CorridaResumen): {
  label: string;
  variant: "success" | "warning" | "danger" | "neutral";
} {
  switch (corrida.status) {
    case "never":
      return { label: t("Not checked"), variant: "neutral" };
    case "queued":
    case "running":
      return { label: t("Checking…"), variant: "neutral" };
    case "failed":
      return { label: t("The check failed"), variant: "danger" };
    default: {
      if (corrida.ready) return { label: t("Ready for production"), variant: "success" };
      const items = corrida.items ?? [];
      const fallan = items.filter((i) => i.ok === false).length;
      if (fallan > 0) return { label: fallan === 1 ? t("{fallan} missing", { fallan }) : t("{fallan} missing||faltan", { fallan }), variant: "warning" };
      return { label: t("Not enough data"), variant: "neutral" };
    }
  }
}

/** Insignia de un ítem: `ok: null` es "no se pudo evaluar", no un fallo. */
export function estadoItem(ok: boolean | null | undefined): {
  label: string;
  variant: "success" | "danger" | "neutral";
} {
  if (ok === true) return { label: t("Correct"), variant: "success" };
  if (ok === false) return { label: t("Missing"), variant: "danger" };
  return { label: t("No data"), variant: "neutral" };
}

/** Dónde se arregla un ítem de la conexión. El backend manda un id corto, nunca una ruta. */
export function enlaceReparacion(
  action: string | null | undefined,
  connectionId: string,
): { href: string; label: string } | null {
  switch (action) {
    case "reauthorize":
      return { href: "/connections/whatsapp", label: t("Reconnect") };
    case "add_number":
      return { href: `/connections/meta/${connectionId}/numbers`, label: t("View numbers") };
    case "manage_templates":
    case "sync_templates":
      return { href: `/connections/meta/${connectionId}/templates`, label: t("View templates") };
    case "refresh_token":
    case "subscribe_waba":
    case "resubscribe_app":
      return { href: enlaceSaludMeta([connectionId]), label: t("Go to health") };
    default:
      return null;
  }
}
