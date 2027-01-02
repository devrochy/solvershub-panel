import type { StatusMap } from "@/components/domain/status-badge";
import type { ReferidosPrograma, ReferidosReferido } from "@/lib/api/types";
import { ZONA_POR_DEFECTO } from "@/lib/fechas";
import { localeTag, localized, t } from "@/lib/i18n";

/**
 * Programa de referidos del owner (SPEC-55, ADR-0214, HU-REF-11). Los textos hablan de «créditos de
 * regalo» y «Recomienda SolversHub», nunca de comisiones.
 */

export const ESTADOS_DE_REFERIDO = ["atribuido", "en_espera", "otorgado", "anulado", "rechazado"] as const;
export type EstadoDeReferido = (typeof ESTADOS_DE_REFERIDO)[number];

export const REFERIDO_STATUS: StatusMap = localized(() => ({
  atribuido: { label: t("Waiting for their first payment"), variant: "neutral" },
  en_espera: { label: t("On hold"), variant: "warning" },
  otorgado: { label: t("Credits delivered"), variant: "success" },
  anulado: { label: t("Voided"), variant: "neutral" },
  rechazado: { label: t("Didn't apply"), variant: "danger" },
}));

/** Etiquetas cortas del filtro (las del badge son más largas y no caben seis en una fila). */
export const REFERIDO_FILTRO: Record<EstadoDeReferido, string> = localized(() => ({
  atribuido: t("Unpaid"),
  en_espera: t("On hold"),
  otorgado: t("Delivered||entregados"),
  anulado: t("Voided||anulados"),
  rechazado: t("Didn't apply||aplicaron"),
}));

export const LIMITE_DE_REFERIDOS = 10;

/** «12 dic» en la zona del negocio (sin año: la fecha estimada siempre es próxima). */
export function fechaCorta(valor: string | null | undefined, timeZone: string = ZONA_POR_DEFECTO): string {
  if (!valor) return "";
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return "";
  return new Intl.DateTimeFormat(localeTag(), { day: "numeric", month: "short", timeZone })
    .format(fecha)
    .replace(/\./g, "")
    .replace(" de ", " ");
}

/** La línea de fecha de un referido: «En espera · libera el 12 dic», «Entregado el 3 dic» o vacío. */
export function fechaDelReferido(r: Pick<ReferidosReferido, "estado" | "libera_en" | "otorgado_en">, timeZone?: string): string {
  if (r.estado === "en_espera" && r.libera_en) return t("released on {fechaCorta}", { fechaCorta: fechaCorta(r.libera_en, timeZone) });
  if (r.estado === "otorgado" && r.otorgado_en) return t("delivered on {fechaCorta}", { fechaCorta: fechaCorta(r.otorgado_en, timeZone) });
  return "";
}

/** Lo que dice la tabla bajo el nombre en el celular y bajo el badge en escritorio. */
export function detalleDelReferido(r: ReferidosReferido, timeZone?: string): string {
  const etiqueta = REFERIDO_STATUS[r.estado]?.label ?? r.estado;
  const fecha = fechaDelReferido(r, timeZone);
  if (r.estado === "en_espera" && fecha) return `${etiqueta} · ${fecha}`;
  if (r.motivo_publico && (r.estado === "anulado" || r.estado === "rechazado")) return `${etiqueta} · ${r.motivo_publico}`;
  return etiqueta;
}

/** Texto que se manda por WhatsApp; el enlace lo arma la API (`enlace`), no el panel. */
export function textoParaCompartir(enlace: string): string {
  return t("I recommend SolversHub: an AI assistant on WhatsApp for your business. Join with my link and get free credits: {enlace}", { enlace });
}

export function enlaceDeWhatsApp(enlace: string): string {
  return `https://wa.me/?text=${encodeURIComponent(textoParaCompartir(enlace))}`;
}

/** «15 días» / «1 día»; sin dato, una frase que no promete un número. */
export function esperaEnPalabras(dias: number | null | undefined): string {
  if (!dias || dias < 1) return t("a few days");
  return dias === 1 ? t("1 day") : t("{dias} days", { dias });
}

export function reglasDelPrograma(programa: Pick<ReferidosPrograma, "espera_dias">): string[] {
  const espera = esperaEnPalabras(programa.espera_dias);
  return [
    t("Share your code or link with another business that could use SolversHub."),
    t("When that business signs up and pays for its first plan, you both get free credits."),
    t("Credits are delivered {espera} after that first payment, to confirm the payment holds.", { espera }),
    t("If the payment is reversed during the wait, the referral is voided and no credits are delivered."),
    t("A business only counts once, and you can't refer yourself."),
  ];
}

export type FiltrosDeReferidos = { estado?: string; cursor?: string };

export function estadoValido(estado: string | undefined): EstadoDeReferido | undefined {
  return (ESTADOS_DE_REFERIDO as readonly string[]).includes(estado ?? "") ? (estado as EstadoDeReferido) : undefined;
}

/** Consulta a la API: solo viajan el estado válido y un cursor opaco acotado. */
export function consultaDeReferidos(sp: FiltrosDeReferidos): string {
  const q = new URLSearchParams({ limit: String(LIMITE_DE_REFERIDOS) });
  const estado = estadoValido(sp.estado);
  if (estado) q.set("estado", estado);
  if (sp.cursor && sp.cursor.length <= 200) q.set("cursor", sp.cursor);
  return `?${q.toString()}`;
}

/** Enlace de la página con los filtros actuales y los cambios pedidos (`undefined` quita el filtro). */
export function enlaceDeReferidos(sp: FiltrosDeReferidos, cambios: Partial<Record<keyof FiltrosDeReferidos, string | undefined>> = {}): string {
  const q = new URLSearchParams();
  const siguiente = { ...sp, ...cambios };
  // Cambiar el filtro vuelve a la primera página.
  if ("estado" in cambios && !("cursor" in cambios)) delete siguiente.cursor;
  const estado = estadoValido(siguiente.estado);
  if (estado) q.set("estado", estado);
  if (siguiente.cursor) q.set("cursor", siguiente.cursor);
  const qs = q.toString();
  return qs ? `/referrals?${qs}` : "/referrals";
}
