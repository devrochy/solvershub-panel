import { invalido, responder } from "@/app/api/agent-editor/respuesta";
import { apiFetch } from "@/lib/api/server";
import type { ReferidosProgramaOut } from "@/lib/api/types";
import { t } from "@/lib/i18n";

/** Los únicos campos del parche; `activo` no está: el interruptor es `encender` y `apagar`. */
const CAMPOS = [
  "espera_dias",
  "vigencia_atribucion_dias",
  "vigencia_pago_dias",
  "espera_sin_ciclo_max_dias",
  "proveedores_que_califican",
  "referidor_plan_minimo",
  "tope_otorgados_mes_referidor",
  "tope_creditos_mes_referidor",
  "tope_creditos_mes_programa",
  "recompensas",
  "motivo",
] as const;

/** BFF (master): cambia parámetros del programa de referidos. Solo viajan los campos del contrato. */
export async function PUT(request: Request) {
  const cuerpo = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!cuerpo || typeof cuerpo !== "object" || Array.isArray(cuerpo)) return invalido(t("Invalid request."));
  const parche = Object.fromEntries(CAMPOS.filter((c) => cuerpo[c] !== undefined).map((c) => [c, cuerpo[c]]));
  if (Object.keys(parche).length === 0) return invalido(t("There's nothing to change."));
  return responder(await apiFetch<ReferidosProgramaOut>("/admin/platform/referidos/programa", { method: "PUT", body: parche }));
}
