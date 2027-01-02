import { invalido, responder } from "@/app/api/agent-editor/respuesta";
import { apiFetch } from "@/lib/api/server";
import type { ReferidosProgramaOut } from "@/lib/api/types";
import { MOTIVO_MAX } from "@/lib/referidos-plataforma";
import { t } from "@/lib/i18n";

type Ctx = { params: Promise<{ accion: string }> };

/** BFF (master): encender o apagar el programa. El motivo es obligatorio y queda en la auditoría. */
export async function POST(request: Request, ctx: Ctx) {
  const { accion } = await ctx.params;
  if (accion !== "encender" && accion !== "apagar") return invalido();
  const cuerpo = (await request.json().catch(() => null)) as { motivo?: unknown } | null;
  const motivo = typeof cuerpo?.motivo === "string" ? cuerpo.motivo.trim() : "";
  if (!motivo) return invalido(t("Provide the reason."));
  return responder(
    await apiFetch<ReferidosProgramaOut>(`/admin/platform/referidos/programa/${accion}`, {
      method: "POST",
      body: { motivo: motivo.slice(0, MOTIVO_MAX) },
    }),
  );
}
