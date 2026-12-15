import { NextResponse } from "next/server";

import { invalido, responder, UUID } from "@/app/api/agent-editor/respuesta";
import { apiFetch } from "@/lib/api/server";

type Ctx = { params: Promise<{ id: string }> };

/** BFF: código de vínculo de un solo uso (Telegram y QR). Se muestra una vez: la respuesta no se guarda en cachés. */
export async function POST(_request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  if (!UUID.test(id)) return invalido();
  const res = responder(await apiFetch<unknown>(`/admin/connections/${id}/access/link-code`, { method: "POST" }));
  if (res instanceof NextResponse) res.headers.set("Cache-Control", "no-store");
  return res;
}
