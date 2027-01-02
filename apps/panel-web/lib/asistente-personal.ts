import type { PublishTarget } from "@/lib/api/types";
import { t } from "@/lib/i18n";

/**
 * El asistente personal en el recorrido de creación (HU-PERS-09, ADR-0227 §8 y ADR-0228 §9). Un personal tiene la
 * agenda y los pagos de una persona: nunca atiende a desconocidos, así que solo se publica en una conexión
 * restringida. El build lo rechaza (`personal_en_conexion_publica`); aquí se evita llegar a ese error.
 */

export const TIPO_PERSONAL = "personal";

export function esAsistentePersonal(key: string | null | undefined): boolean {
  return key === TIPO_PERSONAL;
}

type Destino = Pick<PublishTarget, "covers_skills" | "acceso" | "channel">;

/** ¿Se puede publicar el agente en esta conexión? Un personal, solo en una restringida. */
export function destinoElegible(d: Destino, personal: boolean): boolean {
  return d.covers_skills && (!personal || d.acceso === "restringido");
}

const CANALES_SIN_RESTRINGIR = new Set(["webchat", "web"]);

export type MotivoNoElegible = {
  texto: string;
  /** Adónde ir a resolverlo; `null` si no hay nada que hacer en esa conexión. */
  href: string | null;
  enlace: string | null;
};

/**
 * Por qué una conexión no sirve para un personal, o `null` si sirve, si el agente no es personal o si lo que le
 * falta son habilidades (eso ya lo dice la fila). La explicación va en palabras del dueño, con el paso siguiente.
 */
export function motivoNoElegible(
  d: Pick<
    PublishTarget,
    "connection_id" | "covers_skills" | "acceso" | "channel"
  >,
  personal: boolean,
): MotivoNoElegible | null {
  if (!personal || !d.covers_skills || d.acceso === "restringido") return null;
  if (CANALES_SIN_RESTRINGIR.has(d.channel)) {
    return {
      texto:
        t("It's a web chat: any anonymous visitor writes to it and it can't be restricted."),
      href: null,
      enlace: null,
    };
  }
  return {
    texto:
      t("It's a public connection: anyone could write to your personal assistant."),
    href: `/connections/${d.connection_id}/access`,
    enlace: t("Restrict in Access"),
  };
}

/**
 * Las conexiones marcadas al abrir «Dónde atiende». Un agente de cliente: las que ya lo tienen instalado (o la única);
 * al crear, si nada viene marcado, la primera que sirve. Un personal nunca llega con una pública marcada.
 */
export function elegidasIniciales(
  destinos: readonly Pick<
    PublishTarget,
    "connection_id" | "covers_skills" | "acceso" | "channel" | "installed"
  >[],
  modo: "crear" | "editar",
  personal: boolean,
): string[] {
  const sirven = destinos.filter((d) => destinoElegible(d, personal));
  const propias = sirven
    .filter((d) => d.installed || destinos.length === 1)
    .map((d) => d.connection_id);
  if (modo !== "crear" || propias.length > 0) return propias;
  return sirven[0] ? [sirven[0].connection_id] : [];
}

/** ¿Un personal sin dónde publicar? Debe elegir o crear una conexión restringida. */
export function sinConexionRestringida(
  destinos: readonly Destino[],
  personal: boolean,
): boolean {
  return personal && !destinos.some((d) => destinoElegible(d, true));
}

export const TEXTO_SIN_CONEXION_RESTRINGIDA =
  () => t("Your personal assistant only serves on a restricted connection, so no one else can write to it. Restrict one of your connections, or connect a new one and restrict it.");

/**
 * ¿Un asistente personal que aún no atiende por ningún canal? El build no deja un personal en una conexión pública,
 * así que donde está activo es siempre restringida: basta con que no atienda en ninguna conexión. Con ello se puede
 * probar igual (la prueba corre en un sandbox), pero nadie le puede escribir todavía.
 */
export function aunNoAtiende(personal: boolean, conexiones: readonly { atiende: boolean }[]): boolean {
  return personal && !conexiones.some((c) => c.atiende);
}

export const AVISO_SIN_CANAL =
  () => t("Your personal assistant isn't serving on any channel yet. You can test it here; for it to answer you on your WhatsApp or Telegram, publish it on a restricted connection.");
