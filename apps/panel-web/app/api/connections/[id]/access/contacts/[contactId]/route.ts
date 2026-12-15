import { invalido, responder, UUID } from "@/app/api/agent-editor/respuesta";
import { apiFetch } from "@/lib/api/server";

type Ctx = { params: Promise<{ id: string; contactId: string }> };

/** BFF: quita un contacto autorizado (baja lógica; deja de poder escribir en su próximo mensaje). */
export async function DELETE(_request: Request, ctx: Ctx) {
  const { id, contactId } = await ctx.params;
  if (!UUID.test(id) || !UUID.test(contactId)) return invalido();
  return responder(await apiFetch<unknown>(`/admin/connections/${id}/access/contacts/${contactId}`, { method: "DELETE" }));
}
