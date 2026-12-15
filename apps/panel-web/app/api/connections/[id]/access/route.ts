import { invalido, responder, UUID } from "@/app/api/agent-editor/respuesta";
import { apiFetch } from "@/lib/api/server";

type Ctx = { params: Promise<{ id: string }> };

/** BFF: acceso de una conexión y su lista de contactos (HU-PERS-04, `connection_access.py`). */
export async function GET(_request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  if (!UUID.test(id)) return invalido();
  return responder(await apiFetch<unknown>(`/admin/connections/${id}/access`));
}

/** Pasa la conexión a `publico` o `restringido`. Solo viaja `acceso`: la API es de cuerpo cerrado. */
export async function PUT(request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!UUID.test(id) || !body || (body.acceso !== "publico" && body.acceso !== "restringido")) return invalido();
  return responder(await apiFetch<unknown>(`/admin/connections/${id}/access`, { method: "PUT", body: { acceso: body.acceso } }));
}
