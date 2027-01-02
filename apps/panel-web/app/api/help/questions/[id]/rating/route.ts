import { invalido, reenviarA, UUID } from "@/app/api/feedback/proxy";
import { MOTIVOS } from "@/lib/ayuda/chat";

type Ctx = { params: Promise<{ id: string }> };

/** Dice si la respuesta sirvió; se puede cambiar. El motivo solo acompaña a un «no». */
export async function POST(request: Request, { params }: Ctx) {
  const { id } = await params;
  const cuerpo = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!UUID.test(id) || typeof cuerpo?.util !== "boolean") return invalido();
  const motivo = MOTIVOS.find((m) => m === cuerpo.motivo_no_util) ?? null;
  return reenviarA(`/ayuda/preguntas/${id}/calificacion`, {
    method: "POST",
    json: { util: cuerpo.util, motivo_no_util: cuerpo.util ? null : motivo },
  });
}
