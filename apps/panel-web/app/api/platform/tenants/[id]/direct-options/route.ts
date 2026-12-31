import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { TENANT_COOKIE, apiFetch } from "@/lib/api/server";
import type { OpcionesDirectasBandera } from "@/lib/api/types";
import { UUID, cuerpoValido } from "@/lib/opciones-directas-bandera";
import { t } from "@/lib/i18n";

type Ctx = { params: Promise<{ id: string }> };

/** La API rechaza un `X-Tenant-Id` suspendido: si el negocio activo es el mismo, no se manda. */
async function sinTenantSiEsElMismo(id: string): Promise<{ tenant?: null }> {
  const activo = (await cookies()).get(TENANT_COOKIE)?.value;
  return activo === id ? { tenant: null } : {};
}

function error(res: { status: number; error: string; code?: string }) {
  return NextResponse.json({ error: res.error, code: res.code }, { status: res.status });
}

/** BFF: bandera de las plantillas con opciones de un negocio (solo master, SPEC-40 PR 10b). */
export async function GET(_request: Request, { params }: Ctx) {
  const { id } = await params;
  if (!UUID.test(id)) return NextResponse.json({ error: t("Invalid business.") }, { status: 400 });
  const res = await apiFetch<OpcionesDirectasBandera>(
    `/admin/platform/tenants/${id}/opciones-directas`,
    await sinTenantSiEsElMismo(id),
  );
  return res.ok ? NextResponse.json(res.data) : error(res);
}

/** Enciende o apaga (idempotente, auditado por la API). Solo `{habilitada}` llega a la API. */
export async function PUT(request: Request, { params }: Ctx) {
  const { id } = await params;
  if (!UUID.test(id)) return NextResponse.json({ error: t("Invalid business.") }, { status: 400 });
  const cuerpo = cuerpoValido(await request.json().catch(() => null));
  if (!cuerpo) return NextResponse.json({ error: t("Invalid status.") }, { status: 400 });
  const res = await apiFetch<OpcionesDirectasBandera>(`/admin/platform/tenants/${id}/opciones-directas`, {
    method: "PUT",
    body: cuerpo,
    ...(await sinTenantSiEsElMismo(id)),
  });
  // Sin caché que invalidar: las páginas del editor son dinámicas (cookies) y leen con `no-store`, y el
  // caché del navegador para páginas dinámicas es de 0 s. El cliente hace `router.refresh()` al terminar.
  return res.ok ? NextResponse.json(res.data) : error(res);
}
