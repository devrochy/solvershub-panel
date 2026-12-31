import { NextResponse } from "next/server";
import { cookies } from "next/headers";

import { API_BASE, SESSION_COOKIE, TENANT_COOKIE } from "@/lib/api/server";
import { t } from "@/lib/i18n";

/** BFF: la plantilla CSV de importación de inmuebles (HU-INMO-11). El BFF genérico de packs solo habla JSON. */
export async function GET() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value ?? null;
  const tenant = store.get(TENANT_COOKIE)?.value ?? null;
  if (!token) return NextResponse.json({ error: t("Session required.") }, { status: 401 });
  let res: Response;
  try {
    res = await fetch(`${API_BASE}/api/v1/pack/inmobiliario/importacion/plantilla.csv`, {
      headers: { Authorization: `Bearer ${token}`, ...(tenant ? { "X-Tenant-Id": tenant } : {}) },
      cache: "no-store",
    });
  } catch {
    return NextResponse.json({ error: t("Couldn't reach the backend.") }, { status: 502 });
  }
  if (!res.ok) return NextResponse.json({ error: t("Couldn't download the template.") }, { status: res.status });
  return new NextResponse(await res.arrayBuffer(), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="plantilla-inmuebles.csv"',
    },
  });
}
