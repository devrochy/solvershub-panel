import type { components } from "@/lib/api/schema";
import { t } from "@/lib/i18n";

/**
 * Alta de Instagram con Facebook Login (HU-CHAN-04, ADR-0152): reglas puras de presentación. Sin JSX ni fetch.
 * El panel nunca ve tokens: solo el `code` del popup (que viaja a la API) y las cuentas que ella describe.
 */

export type EstadoInstagram = components["schemas"]["InstagramState"];
export type CuentaDescubierta = components["schemas"]["InstagramAccountOut"];
export type ResultadoConexionInstagram = components["schemas"]["InstagramConnectOut"];

export type BloqueoDelAlta = { titulo: string; texto: string };

/** Por qué no se puede empezar el alta en este entorno o con este plan; `null` si se puede. */
export function bloqueoDelAltaInstagram(
  estado: Pick<EstadoInstagram, "plan_includes" | "meta_configured">,
): BloqueoDelAlta | null {
  if (!estado.plan_includes) {
    return {
      titulo: t("Your plan doesn't include Instagram"),
      texto: t("Instagram comes with Premium and Enterprise. Change plans to connect your business's account."),
    };
  }
  if (!estado.meta_configured) {
    return {
      titulo: t("Connecting Instagram isn't available in this environment"),
      texto: t("The platform's Meta app still needs to be set up for Instagram."),
    };
  }
  return null;
}

/** Cuentas que se pueden marcar: cumplen los roles y no están ya conectadas a este negocio. */
export function cuentaSeleccionable(c: Pick<CuentaDescubierta, "eligible" | "already_connected">): boolean {
  return c.eligible && !c.already_connected;
}

/** Selección inicial: todas las que se pueden conectar. */
export function seleccionInicialInstagram(cuentas: CuentaDescubierta[]): string[] {
  return cuentas.filter(cuentaSeleccionable).map((c) => c.ig_user_id);
}

/** Por qué una cuenta no se puede marcar, o `null` si sí. */
export function motivoCuentaNoSeleccionable(c: CuentaDescubierta): string | null {
  if (c.already_connected) return t("It's already connected to this business.");
  if (!c.eligible) return c.reason ?? t("You don't have the roles Meta requires for the linked Page.");
  return null;
}

/** Nombre de la cuenta: «@usuario», o su ID si Meta no devolvió el usuario. */
export function nombreDeCuenta(c: Pick<CuentaDescubierta, "ig_user_id" | "username">): string {
  return c.username ? `@${c.username}` : t("Account {ig_user_id}", { ig_user_id: c.ig_user_id });
}

/** Texto de una cuenta en el resultado: su nombre si se conoce, si no el ID. */
export function nombreDeCuentaPorId(igUserId: string, cuentas: CuentaDescubierta[]): string {
  const c = cuentas.find((x) => x.ig_user_id === igUserId);
  return c ? nombreDeCuenta(c) : t("Account {igUserId}", { igUserId });
}

/** Aviso cuando la persona no administra ninguna cuenta de Instagram vinculada a una Página. */
export function avisoSinCuentas(paginasSinInstagram: number): string {
  const base = t("We found no Instagram accounts linked to the Pages you manage with that Facebook account.");
  const ayuda =
    ` ${t("The Instagram account must be professional (business or creator) and linked to a Facebook Page.")}`;
  return paginasSinInstagram > 0
    ? (paginasSinInstagram === 1 ? t("{base} 1 of your Pages has no Instagram linked.{ayuda}", { base, ayuda }) : t("{base} {paginasSinInstagram} of your Pages have no Instagram linked.{ayuda}", { base, paginasSinInstagram, ayuda }))
    : `${base}${ayuda}`;
}

export type ResumenConexionInstagram = {
  conectadas: ResultadoConexionInstagram["connected"];
  /** Guardadas, pero Meta no confirmó la suscripción: no reciben mensajes hasta reintentar. */
  sinSuscripcion: ResultadoConexionInstagram["connected"];
  omitidas: ResultadoConexionInstagram["skipped"];
  /** ¿Quedó al menos una cuenta recibiendo mensajes? */
  recibiendo: boolean;
};

export function resumirConexionInstagram(r: ResultadoConexionInstagram): ResumenConexionInstagram {
  return {
    conectadas: r.connected,
    sinSuscripcion: r.connected.filter((c) => !c.subscribed),
    omitidas: r.skipped,
    recibiendo: r.connected.some((c) => c.subscribed),
  };
}

// ------------------------------------------------------------------ Instagram Login (ruta b), cuentas y prueba de humo (4b)
export type CuentaDeInstagram = components["schemas"]["InstagramAccountStatusOut"];
export type DiagnosticoDeInstagram = components["schemas"]["InstagramDiagnosticOut"];

/** Cómo se conectó la cuenta, para la lista: el valor crudo de la API no se muestra. */
export function etiquetaDeRuta(ruta: string | null | undefined): string {
  if (ruta === "ig_instagram_login") return "Instagram Login";
  if (ruta === "ig_facebook_login") return "Facebook Login";
  return t("Instagram connection");
}

/** Estado de la cuenta en la lista: etiqueta, tono y qué hacer. Una cuenta degradada pide reconectar. */
export function estadoDeCuenta(c: Pick<CuentaDeInstagram, "status" | "status_reason">): {
  etiqueta: string;
  tono: "success" | "warning";
  ayuda: string | null;
} {
  if (c.status === "degraded") {
    return {
      etiqueta: t("Degraded"),
      tono: "warning",
      ayuda: c.status_reason ?? t("Access to the account failed: reconnect it with Instagram."),
    };
  }
  return { etiqueta: t("Connected||conectada"), tono: "success", ayuda: null };
}

/** Días hasta que vence el acceso de una cuenta de Instagram Login, o `null` si no aplica. */
export function diasParaVencer(vence: string | null | undefined, ahora: Date = new Date()): number | null {
  if (!vence) return null;
  const ms = new Date(vence).getTime() - ahora.getTime();
  return Number.isFinite(ms) ? Math.floor(ms / 86_400_000) : null;
}

/** Aviso sobre el acceso de la cuenta (se renueva solo cada día; esto es por si el refresco falla). */
export function avisoDeVencimiento(vence: string | null | undefined, ahora: Date = new Date()): string | null {
  const dias = diasParaVencer(vence, ahora);
  if (dias === null) return null;
  if (dias < 0) return t("Access to the account expired: reconnect it with Instagram to start replying again.");
  if (dias <= 5) return dias === 0 ? t("Access to the account expires in less than a day. It renews on its own; if not, reconnect it.") : dias === 1 ? t("Access to the account expires in {dias} day. It renews on its own; if not, reconnect it.", { dias }) : t("Access to the account expires in {dias} days. It renews on its own; if not, reconnect it.", { dias });
  return null;
}

/** Instagram a veces devuelve el código con un `#_` al final: no es parte del código. */
export function limpiarCodigoDeInstagram(code: string): string {
  return code.trim().replace(/#_$/, "");
}

/** ¿La URL de retorno trae lo que hace falta, o el usuario canceló / Instagram devolvió un error? */
export type RetornoDeInstagram =
  | { tipo: "listo"; code: string; state: string }
  | { tipo: "cancelado"; motivo: string }
  | { tipo: "invalido" };

export function interpretarRetorno(params: {
  code?: string;
  state?: string;
  error?: string;
  error_reason?: string;
  error_description?: string;
}): RetornoDeInstagram {
  if (params.error) {
    const quien = params.error === "access_denied" ? t("You canceled the authorization in Instagram.") : t("Instagram didn't authorize the connection.");
    return { tipo: "cancelado", motivo: quien };
  }
  const code = limpiarCodigoDeInstagram(params.code ?? "");
  const state = (params.state ?? "").trim();
  if (!code || !state) return { tipo: "invalido" };
  return { tipo: "listo", code, state };
}

/** Qué decirle a la persona según lo más probable cuando la prueba de humo no recibió el mensaje. */
export function explicarDiagnostico(causa: string | null | undefined): { titulo: string; pasos: string[] } {
  switch (causa) {
    case "token_degraded":
      return {
        titulo: t("Access to the account failed"),
        pasos: [t("Reconnect the account with Instagram from this screen. Meanwhile it doesn't receive or reply to messages.")],
      };
    case "not_subscribed":
      return {
        titulo: t("Meta didn't confirm that the account can receive messages"),
        pasos: [t("Connect the account again. If the problem continues, check that the app has Instagram messaging turned on.")],
      };
    default:
      return {
        titulo: t("The test message didn't arrive"),
        pasos: [
          t("In Instagram, open Settings → Messages and story replies → Connected tools."),
          t("Turn on “Allow access to messages”. If it's off, Meta doesn't deliver the messages and never reports it as an error."),
          t("Confirm that the account is professional (business or creator) and that you sent the message from another profile."),
          t("Test again."),
        ],
      };
  }
}
