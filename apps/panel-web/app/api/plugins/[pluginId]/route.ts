import { NextResponse } from "next/server";

import { apiFetch } from "@/lib/api/server";
import { t } from "@/lib/i18n";

// ADR-0206 (HU-AOS-91): activar o desactivar a nivel negocio se retiró (la API responde 410);
// la habilidad se instala en el agente que la usa. Solo queda reintentar su salud.
const ACTIONS = new Set(["retry"]);

/** BFF: reintenta la salud de una habilidad en el tenant activo. */
export async function POST(request: Request, ctx: { params: Promise<{ pluginId: string }> }) {
  const { pluginId } = await ctx.params;
  const body = (await request.json().catch(() => null)) as { action?: string } | null;
  const action = body?.action ?? "";
  if (!ACTIONS.has(action)) {
    return NextResponse.json({ error: t("Invalid action.") }, { status: 400 });
  }

  const res = await apiFetch(`/admin/plugins/${encodeURIComponent(pluginId)}/action`, {
    method: "POST",
    body: { action },
  });
  if (!res.ok) {
    return NextResponse.json({ error: res.error }, { status: res.status });
  }
  return NextResponse.json({ ok: true });
}

/** BFF: guarda la config de una habilidad reenviando el Bearer del panel. */
export async function PUT(request: Request, ctx: { params: Promise<{ pluginId: string }> }) {
  const { pluginId } = await ctx.params;
  const body = (await request.json().catch(() => null)) as { values?: unknown } | null;
  if (!body || typeof body.values !== "object" || body.values === null) {
    return NextResponse.json({ error: { message: t("Invalid body.") } }, { status: 400 });
  }
  // `apiFetch` reenvía Authorization y X-Tenant-Id (cookie `panel_tenant`):
  // sin el tenant, la config se guardaba en el negocio equivocado (N-11).
  const res = await apiFetch(`/admin/plugins/${encodeURIComponent(pluginId)}/config`, {
    method: "PUT",
    body,
  });
  if (!res.ok) {
    return NextResponse.json({ error: { message: res.error } }, { status: res.status });
  }
  return NextResponse.json(res.data ?? { ok: true }, { status: res.status });
}
