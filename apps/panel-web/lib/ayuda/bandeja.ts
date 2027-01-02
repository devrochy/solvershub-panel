/** Plataforma → Chat de ayuda (SPEC-64, HU-AYU-07): filtros, mes y textos de la página. */
import type { StatusMap } from "@/components/domain/status-badge";
import type { AyudaConsultaRecibida, AyudaResumen } from "@/lib/api/types";
import { textoDeRespuesta } from "@/lib/ayuda/chat";
import { localized, t } from "@/lib/i18n";
import { mesLargo } from "@/lib/i18n/meses";
import { itemDeRuta } from "@/lib/shell/sesion";

export const RUTA = "/platform/help";

/** Cada pestaña y lo que pide a la API. La primera es la que se abre: lo que le falta a la guía. */
const PESTANAS = {
  sin_respuesta: "resultado=sin_respuesta",
  no_sirvio: "util=false",
  fuera_de_tema: "resultado=fuera_de_tema",
  fallaron: "resultado=error",
  todas: "",
} as const;
export type Pestana = keyof typeof PESTANAS;

export const ETIQUETA_DE_PESTANA: Record<Pestana, string> = localized(() => ({
  sin_respuesta: t("Unanswered||preguntas"),
  no_sirvio: t("Didn't help"),
  fuera_de_tema: t("Off topic"),
  fallaron: t("Failed||preguntas"),
  todas: t("All||todas"),
}));
export const ORDEN = Object.keys(PESTANAS) as Pestana[];

export type FiltrosDeAyuda = { ver?: string; mes?: string; cursor?: string };

export function pestanaDe(sp: FiltrosDeAyuda): Pestana {
  return ORDEN.find((p) => p === sp.ver) ?? "sin_respuesta";
}

/** Solo un mes escrito como `AAAA-MM` y que no sea futuro; si no, el mes en curso (en UTC, como el tope). */
export function mesDe(sp: FiltrosDeAyuda, ahora: Date = new Date()): string {
  const actual = ahora.toISOString().slice(0, 7);
  return sp.mes && /^20\d{2}-(0[1-9]|1[0-2])$/.test(sp.mes) && sp.mes <= actual ? sp.mes : actual;
}

export function mesVecino(mes: string, paso: 1 | -1): string {
  const [anio, m] = mes.split("-").map(Number);
  return new Date(Date.UTC(anio, m - 1 + paso, 1)).toISOString().slice(0, 7);
}

/** «enero de 2027» · “January 2027”. */
export function nombreDelMes(mes: string): string {
  const [anio, m] = mes.split("-");
  return t("{month} {year}||mes", { month: mesLargo(Number(m) - 1), year: anio });
}

export function consultaDePreguntas(sp: FiltrosDeAyuda): string {
  const qs = new URLSearchParams(PESTANAS[pestanaDe(sp)]);
  if (sp.cursor && sp.cursor.length <= 200 && /^[A-Za-z0-9_=-]+$/.test(sp.cursor)) qs.set("cursor", sp.cursor);
  qs.set("limit", "25");
  return `?${qs}`;
}

/** Enlace de la página. Sin cursor: cambiar de pestaña vuelve a la primera página. */
export function enlaceDeAyuda(sp: FiltrosDeAyuda, cambio: Partial<FiltrosDeAyuda> = {}): string {
  const todo = { ...sp, cursor: undefined, ...cambio };
  const qs = new URLSearchParams();
  for (const clave of ["ver", "mes", "cursor"] as const) if (todo[clave]) qs.set(clave, todo[clave]);
  return `${RUTA}${qs.size ? `?${qs}` : ""}`;
}

export const RESULTADO: StatusMap = localized(() => ({
  respondida: { label: t("Answered||pregunta"), variant: "success" },
  sin_respuesta: { label: t("Unanswered||pregunta"), variant: "warning" },
  fuera_de_tema: { label: t("Off topic"), variant: "neutral" },
  requiere_administrador: { label: t("Needs an administrator"), variant: "neutral" },
  solo_enlaces: { label: t("Links only"), variant: "warning" },
  error: { label: t("Failed||pregunta"), variant: "danger" },
  en_proceso: { label: t("In progress"), variant: "neutral" },
}));

/** Dónde estaba la persona: «Panel · Conexiones», «App · /cobranza». */
export function pantallaDe(c: Pick<AyudaConsultaRecibida, "superficie" | "ruta">): string {
  const donde = c.superficie === "apk" ? t("App||superficie") : t("Panel||superficie");
  if (!c.ruta) return donde;
  return `${donde} · ${(c.superficie === "panel" && itemDeRuta(c.ruta)?.label) || c.ruta}`;
}

export const textoVencido = () => t("This text is no longer stored.");

/** Lo que leyó la persona. Sin pregunta guardada, el texto ya se venció; con ella, no llegó a contestarse. */
export function respuestaDe(c: Pick<AyudaConsultaRecibida, "pregunta" | "respuesta" | "resultado">): string {
  if (c.pregunta === null) return textoVencido();
  if (c.resultado === "error" || c.resultado === "en_proceso") return t("It didn't get an answer.");
  return textoDeRespuesta({ resultado: c.resultado, respuesta: c.respuesta });
}

/** Cuánto del tope va gastado, y su tono: el aviso por correo sale al 80 % y al 100 % la ayuda deja de redactar. */
export function avanceDelTope(r: Pick<AyudaResumen, "gasto_usd" | "tope_usd">): { porcentaje: number; tono: "default" | "warning" | "danger" } {
  const porcentaje = r.tope_usd > 0 ? (r.gasto_usd / r.tope_usd) * 100 : 100;
  return { porcentaje, tono: porcentaje >= 100 ? "danger" : porcentaje >= 80 ? "warning" : "default" };
}
