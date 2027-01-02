/**
 * Requisitos de Embedded Signup de la app de la plataforma (HU-SH-05): resumen de la última
 * revisión de «App de Meta» (HU-CONN-07), que es la que revisa lo del servidor (variables de la
 * app, webhook en HTTPS y su suscripción). Los requisitos no repiten esos chequeos. La revisión vale
 * 30 días: el backend dice si venció (`expired`) y cuándo vence (`expires_at`).
 */
import type { components } from "@/lib/api/schema";
import { ZONA_POR_DEFECTO } from "@/lib/fechas";
import { formatDateTime } from "@/lib/format";
import { t } from "@/lib/i18n";

export type RevisionPlataforma = components["schemas"]["EsPlatformCheck"];

export function resumenRevision(
  revision: RevisionPlataforma,
  timeZone: string = ZONA_POR_DEFECTO,
): string {
  const fecha = revision.finished_at ? ` (${formatDateTime(revision.finished_at, timeZone)})` : "";
  switch (revision.status) {
    case "never":
      return t("The platform's Meta app hasn't been reviewed yet.");
    case "queued":
    case "running":
      return t("The Meta app review is in progress.");
    case "failed":
      return t("The last Meta app review failed: review it again.");
    default:
      if (revision.expired) {
        // Vale 30 días (decisión del dueño, 2026-10-10): vencida, hay que revisar de nuevo.
        return t("The last review expired{fecha}: it's valid for 30 days, run the review again in Meta app.", { fecha });
      }
      return revision.ok ? t("The last review is green{fecha}.", { fecha }) : t("The last review has pending items{fecha}:", { fecha });
  }
}

/** «Faltan 2 aprobaciones de Meta y 1 chequeo del servidor»; lista, «Lista para que los negocios conecten su WhatsApp». */
export function faltaEnPalabras(estado: {
  ready: boolean;
  manual: { done: boolean }[];
  platform_check: { expired: boolean; pending: string[] };
}): string {
  if (estado.ready) return t("Ready for businesses to connect their WhatsApp with Facebook.");
  const aprobaciones = estado.manual.filter((m) => !m.done).length;
  const revision = estado.platform_check;
  const chequeos = revision.expired ? 1 : revision.pending.length;
  const partes = [
    aprobaciones > 0 ? (aprobaciones === 1 ? t("{aprobaciones} Meta approval", { aprobaciones }) : t("{aprobaciones} Meta approvals", { aprobaciones })) : null,
    chequeos > 0 ? (revision.expired ? t("a new server review") : (chequeos === 1 ? t("{chequeos} server check", { chequeos }) : t("{chequeos} server checks", { chequeos }))) : null,
  ].filter(Boolean);
  if (partes.length === 0) return t("The server still needs to be reviewed in “Meta app”.");
  return aprobaciones + chequeos === 1 ? t("Still needed: {partes}.", { partes: partes.join(" y ") }) : t("Still needed: {partes}.||faltan", { partes: partes.join(" y ") });
}
