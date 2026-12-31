/**
 * Vista previa de una importación (HU-QA-12, SPEC-45): el resumen de lo que se crearía. Lo usa la precarga del
 * catálogo; la importación con plantilla fija por agente se retiró de la ficha del agente (2026-11-14).
 */
import type { VistaPreviaImportacion } from "@/lib/api/types";
import { joinList, t } from "@/lib/i18n";

/** «12 filas: 9 nuevas, 2 ya existían y 1 con error». */
export function resumenDeVistaPrevia(v: Pick<VistaPreviaImportacion, "total_filas" | "nuevas" | "existentes" | "con_errores">): string {
  const partes: string[] = [];
  partes.push(v.nuevas === 1 ? t("{nuevas} new", { nuevas: v.nuevas }) : t("{nuevas} new||nuevas", { nuevas: v.nuevas }));
  partes.push(v.existentes === 1 ? t("{existentes} already existed", { existentes: v.existentes }) : t("{existentes} already existed||existian", { existentes: v.existentes }));
  partes.push(v.con_errores === 1 ? t("{con_errores} with error", { con_errores: v.con_errores }) : t("{con_errores} with errors", { con_errores: v.con_errores }));
  const filas = v.total_filas === 1 ? t("{total_filas} row", { total_filas: v.total_filas }) : t("{total_filas} rows", { total_filas: v.total_filas });
  return `${filas}: ${joinList(partes)}.`;
}
