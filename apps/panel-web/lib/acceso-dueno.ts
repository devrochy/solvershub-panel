/**
 * Acceso del dueño al crear un negocio (agent-core ADR-0175). La API no devuelve el enlace:
 * solo dice qué pasó con el correo. Esta función lo traduce a un mensaje para quien opera,
 * con el siguiente paso cuando el correo no salió.
 */
import type { TenantOwnerInvitation } from "@/lib/api/types";
import { localeTag, t } from "@/lib/i18n";

export type MensajeAcceso = {
  /** `ok`: salió o no hay nada que hacer; `aviso`: el negocio existe pero falta entregar el acceso. */
  tono: "ok" | "aviso";
  texto: string;
};

const SIGUIENTE_PASO = () => t("Use “Resend access” in the business's “Actions”.");

function vence(expiresAt: string | null | undefined): string {
  if (!expiresAt) return "";
  const fecha = new Date(expiresAt);
  if (Number.isNaN(fecha.getTime())) return "";
  return fecha.toLocaleDateString(localeTag(), { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" });
}

/** Mensaje al crear el negocio (o al reenviar el acceso). */
export function mensajeAcceso(invitation: TenantOwnerInvitation, { reenvio = false } = {}): MensajeAcceso {
  const creado = reenvio ? "" : `${t("Business created.")} `;
  const fecha = vence(invitation.expires_at);
  switch (invitation.estado) {
    case "enviado":
      return {
        tono: "ok",
        texto:
          invitation.tipo === "enlace"
            ? (fecha ? t("{creado}We sent the owner a link to set their password (expires on {fecha}).", { creado, fecha }) : t("{creado}We sent the owner a link to set their password.", { creado }))
            : t("{creado}We sent the owner an email so they can accept the invitation to the business in the app.", { creado }),
      };
    case "sin_smtp":
      return {
        tono: "aviso",
        texto: reenvio ? t("{creado}The email wasn't sent: the server doesn't have the system email set up. Set it up and try again.", { creado }) : t("{creado}The email wasn't sent: the server doesn't have the system email set up. Set it up and then use “Resend access” in the business's “Actions”.", { creado }),
      };
    case "fallido":
      return {
        tono: "aviso",
        texto: reenvio ? t("{creado}The email didn't go out (the mail server didn't respond). Try again in a few minutes.", { creado }) : t("{creado}The email didn't go out (the mail server didn't respond). {SIGUIENTE_PASO}", { creado, SIGUIENTE_PASO: SIGUIENTE_PASO() }),
      };
    case "ya_emitida":
      return {
        tono: "ok",
        texto: t("{creado}Access had already been sent to the owner. If they didn't get it, use “Resend access”.", { creado }),
      };
    case "ya_es_miembro":
      return { tono: "ok", texto: t("{creado}That account is already part of the business: they sign in with their password.", { creado }) };
  }
}
