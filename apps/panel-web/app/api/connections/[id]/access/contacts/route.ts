import { invalido, responder, UUID } from "@/app/api/agent-editor/respuesta";
import { apiFetch } from "@/lib/api/server";

type Ctx = { params: Promise<{ id: string }> };

/** BFF: autoriza un número de WhatsApp (Meta o Twilio). Solo viajan los campos que acepta la API. */
export async function POST(request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!UUID.test(id) || !body || typeof body.numero !== "string" || !body.numero.trim()) return invalido();
  const payload: Record<string, unknown> = { numero: body.numero };
  if (typeof body.etiqueta === "string" && body.etiqueta.trim()) payload.etiqueta = body.etiqueta.trim();
  return responder(await apiFetch<unknown>(`/admin/connections/${id}/access/contacts`, { method: "POST", body: payload }));
}
