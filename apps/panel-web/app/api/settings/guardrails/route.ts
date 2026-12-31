import { NextResponse } from "next/server";

import { responder } from "@/app/api/agent-editor/respuesta";
import { apiFetch } from "@/lib/api/server";
import { t } from "@/lib/i18n";

/** BFF: apaga o enciende las validaciones de UN módulo (HU-CFG-14), reenviando el Bearer y el negocio activo. */
export async function PUT(request: Request) {
  const body = (await request.json().catch(() => null)) as { plugin_id?: unknown; disabled?: unknown } | null;
  if (!body || typeof body.plugin_id !== "string" || !Array.isArray(body.disabled)) {
    return NextResponse.json({ error: t("Invalid body.") }, { status: 400 });
  }
  const res = await apiFetch("/admin/settings/guardrails", {
    method: "PUT",
    body: { plugin_id: body.plugin_id, disabled: body.disabled.filter((n): n is string => typeof n === "string") },
  });
  return responder(res);
}
