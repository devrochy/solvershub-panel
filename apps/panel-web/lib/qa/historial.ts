/** Historial de una prueba en frases claras (SPEC-30): nunca el nombre crudo del campo. */
import type { QaEvento } from "@/lib/api/types";
import { ESTADO_CONFIG, ESTADO_PASO, etiquetaPrueba, type EstadoConfig, type EstadoPaso } from "@/lib/qa/estados";
import { t } from "@/lib/i18n";

function paso(valor: string | null | undefined): string {
  return valor ? (ESTADO_PASO[valor as EstadoPaso]?.label ?? valor) : t("unmarked");
}

function config(valor: string | null | undefined): string {
  return valor ? (ESTADO_CONFIG[valor as EstadoConfig]?.label ?? valor) : "—";
}

function recorte(texto: string | null | undefined, max = 120): string {
  const limpio = (texto ?? "").replace(/\s+/g, " ").trim();
  return limpio.length > max ? `${limpio.slice(0, max - 1)}…` : limpio;
}

export function describirEvento(ev: QaEvento): string {
  const enPaso = ev.paso ? `${t("Step {paso}:", { paso: ev.paso })} ` : "";
  switch (ev.campo) {
    case "paso.estado":
      return `${enPaso}${paso(ev.antes)} → ${paso(ev.despues)}`;
    case "paso.nota":
      return ev.despues ? t("{enPaso}note “{recorte}”", { enPaso, recorte: recorte(ev.despues) }) : t("{enPaso}removed the note", { enPaso });
    case "prueba.estado":
      return t("The test went from {etiquetaPrueba} to {etiquetaPrueba2}", { etiquetaPrueba: etiquetaPrueba(ev.antes), etiquetaPrueba2: etiquetaPrueba(ev.despues) });
    case "prueba.nota":
      return ev.despues ? t("General note “{recorte}”", { recorte: recorte(ev.despues) }) : t("Removed the general note");
    case "adjunto.agregado":
      return t("{enPaso}added screenshot {despues}", { enPaso, despues: ev.despues ?? "" }).trim();
    case "adjunto.quitado":
      return t("{enPaso}removed screenshot {antes}", { enPaso, antes: ev.antes ?? "" }).trim();
    case "config.estado":
      return `${config(ev.antes)} → ${config(ev.despues)}`;
    case "config.nota":
      return ev.despues ? t("Note “{recorte}”", { recorte: recorte(ev.despues) }) : t("Removed the note");
    case "ejecucion.iniciada":
      return t("Started the run");
    case "ejecucion.enviada":
      return t("Submitted their report");
    case "ciclo.abierto":
      return t("Opened cycle “{despues}”", { despues: ev.despues ?? "" });
    case "ciclo.cerrado":
      return t("Closed cycle “{despues}”", { despues: ev.despues ?? "" });
    case "catalogo.importado":
      return t("Imported catalog {despues}", { despues: ev.despues ?? "" }).trim();
    default:
      return t("Change recorded");
  }
}
