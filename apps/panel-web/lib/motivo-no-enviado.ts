import { localized, t } from "@/lib/i18n";

/**
 * Texto para el dueño de por qué un mensaje no salió (`messages.error_reason`). Solo los motivos que el dueño puede
 * entender o resolver; el resto queda como «No enviado.» (el código técnico se ve en el detalle del turno).
 */
const TEXTOS: Record<string, string> = localized(() => ({
  sin_plantilla: t("Not sent: the customer hadn't written in over 24 h and the notice has no template."),
  // HU-ARCH-37: con el asistente en pausa no sale nada automático; al reactivarlo no se reenvía.
  negocio_pausado: t("Not sent: the assistant was paused. It isn't resent when you resume it."),
  cliente_pausado: t("Not sent: the assistant was paused for this customer. It isn't resent when you resume it."),
}));

export function textoDeNoEnviado(motivo: string | null | undefined): string {
  return (motivo && TEXTOS[motivo]) || t("Not sent.");
}
