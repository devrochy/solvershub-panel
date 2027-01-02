import { NextResponse } from "next/server";

import { CLAVE_DE_IDEMPOTENCIA } from "@/app/api/feedback/proxy";
import { API_BASE, apiFetch } from "@/lib/api/server";

/**
 * BFF genérico para la API admin de packs (ADR-0079).
 * `/api/pack/<pack>/<...>` → `agent-core/api/v1/pack/<pack>/<...>` con Bearer y
 * X-Tenant-Id del panel. Evita una ruta BFF por acción de cada pack. `Idempotency-Key` pasa si viene bien formada; si
 * falta, la API decide si la exige.
 */
async function proxy(request: Request, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params;
  const url = new URL(request.url);
  // `apiFetch` ya antepone `/api/v1`.
  const target = `/pack/${(path ?? []).join("/")}${url.search}`;

  let res;
  if (request.method === "GET") {
    res = await apiFetch(target);
  } else {
    const body = await request.json().catch(() => undefined);
    const clave = request.headers.get("Idempotency-Key")?.trim() ?? "";
    res = await apiFetch(target, {
      method: request.method as "POST" | "PUT" | "PATCH" | "DELETE",
      body,
      ...(CLAVE_DE_IDEMPOTENCIA.test(clave) ? { headers: { "Idempotency-Key": clave } } : {}),
    });
  }
  if (!res.ok) {
    // `code` y `details`: la pantalla decide con ellos (p. ej. `stock_changed` trae el stock vigente).
    return NextResponse.json(
      { error: res.error, code: res.code ?? null, details: res.details ?? null, ...(res.fields ? { fields: res.fields } : {}) },
      { status: res.status },
    );
  }
  // Se propaga el status de la API (201 al crear, 204 sin cuerpo).
  if (res.status === 204) {
    return new NextResponse(null, { status: 204 });
  }
  return NextResponse.json(res.data ?? { ok: true }, { status: res.status });
}

export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
export const PATCH = proxy;
export const DELETE = proxy;

// Referencia a API_BASE para dejar explícito que el proxy usa el backend del panel.
void API_BASE;
