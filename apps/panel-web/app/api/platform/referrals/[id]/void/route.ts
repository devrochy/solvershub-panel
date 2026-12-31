import { UUID, invalido, responder } from "@/app/api/agent-editor/respuesta";
import { apiFetch } from "@/lib/api/server";
import type { ReferidoFila } from "@/lib/api/types";
import { MOTIVO_MAX, MOTIVO_MIN_ANULAR } from "@/lib/referidos-plataforma";
import { t } from "@/lib/i18n";

type Ctx = { params: Promise<{ id: string }> };

/**
 * BFF (master): anula un referido `atribuido` o `en_espera`. Solo viaja el motivo (3 a 300 caracteres). Un
 * `409 ya_otorgado` pasa con su `code`: los créditos ya salieron y el panel lo explica.
 */
export async function POST(request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  if (!UUID.test(id)) return invalido();
  const cuerpo = (await request.json().catch(() => null)) as { motivo?: unknown } | null;
  const motivo = typeof cuerpo?.motivo === "string" ? cuerpo.motivo.trim() : "";
  if (motivo.length < MOTIVO_MIN_ANULAR) return invalido(t("Enter the reason (at least {MOTIVO_MIN_ANULAR} characters).", { MOTIVO_MIN_ANULAR }));
  return responder(
    await apiFetch<ReferidoFila>(`/admin/platform/referidos/${id}/anular`, { method: "POST", body: { motivo: motivo.slice(0, MOTIVO_MAX) } }),
  );
}
