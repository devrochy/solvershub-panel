import { localized, t } from "@/lib/i18n";

/** Resultado de volver del OAuth de Google (`?google=`), compartido por Agenda y la ficha de la conexión. */
const AVISOS: Record<string, { tone: string; texto: string }> = localized(() => ({
  ok: { tone: "text-status-success-fg", texto: t("Google Calendar connected.") },
  cancelado: { tone: "text-status-warning-fg", texto: t("You canceled the Google authorization.") },
  error: { tone: "text-status-danger-fg", texto: t("Couldn't complete the connection with Google.") },
  otro_negocio: {
    tone: "text-status-danger-fg",
    texto:
      t("Not connected: you switched businesses while authorizing with Google. Connect again from the right business."),
  },
  otra_cuenta: {
    tone: "text-status-danger-fg",
    texto:
      t("You authorized a different Google account from the one on this connection. For another account, use “Connect another account”."),
  },
  not_configured: {
    tone: "text-status-warning-fg",
    texto: t("Set up the pack's Google credentials before connecting."),
  },
}));

export function avisoDeGoogle(codigo: string | undefined) {
  return codigo ? AVISOS[codigo] : undefined;
}

export function AvisoGoogle({ codigo }: { codigo: string | undefined }) {
  const aviso = avisoDeGoogle(codigo);
  if (!aviso) return null;
  return (
    <p role="status" className={aviso.tone}>
      {aviso.texto}
    </p>
  );
}
