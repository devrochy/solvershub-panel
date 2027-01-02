import { NextResponse } from "next/server";

import { mensajeDelPedidoDeCodigo } from "@/lib/acceso";
import { API_BASE } from "@/lib/api/server";
import { clientIpHeaders } from "@/lib/client-ip";
import { t } from "@/lib/i18n";

/**
 * BFF: pide el código de recuperación (ADR-0098). La API responde siempre igual, exista o no
 * la cuenta; el panel también, para no revelar qué correos tienen cuenta. Lo que sí se avisa es una
 * falla de la API (5xx, 429, red): antes se tragaba y la persona esperaba un correo que nunca salía.
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { identifier?: unknown } | null;
  const identifier = typeof body?.identifier === "string" ? body.identifier.trim() : "";
  if (!identifier) {
    return NextResponse.json({ error: t("Enter your email.") }, { status: 400 });
  }
  let res: Response;
  try {
    res = await fetch(`${API_BASE}/api/v1/auth/forgot-password`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...clientIpHeaders(request.headers) },
      body: JSON.stringify({ identifier }),
      cache: "no-store",
    });
  } catch {
    return NextResponse.json({ error: t("Couldn't reach the server.") }, { status: 502 });
  }
  if (!res.ok) {
    console.error("password_forgot_api_error", { status: res.status });
    return NextResponse.json({ error: mensajeDelPedidoDeCodigo(res.status) }, { status: res.status === 429 ? 429 : 502 });
  }
  return NextResponse.json({ ok: true });
}
