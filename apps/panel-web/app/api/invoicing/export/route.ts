import { textoDeLaApi } from "@/lib/api/idioma";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { API_BASE, SESSION_COOKIE, TENANT_COOKIE } from "@/lib/api/server";
import { t } from "@/lib/i18n";

/**
 * Descarga del CSV de la bandeja. El BFF genérico de packs devuelve JSON; el CSV pasa como archivo, con el
 * token de la cookie y solo los filtros que la API conoce. `Cache-Control: no-store`: lleva nombres de clientes.
 */
export async function GET(request: Request) {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  const tenant = store.get(TENANT_COOKIE)?.value;
  if (!token) return NextResponse.json({ error: t("Your session ended. Sign in again.") }, { status: 401 });

  const entrada = new URL(request.url).searchParams;
  const salida = new URLSearchParams();
  for (const clave of ["status", "document_type", "date_from", "date_to"]) {
    const valor = entrada.get(clave);
    if (valor) salida.set(clave, valor);
  }
  let res: Response;
  try {
    res = await fetch(`${API_BASE}/api/v1/pack/invoicing/invoices/export${salida.size ? `?${salida.toString()}` : ""}`, {
      headers: { Authorization: `Bearer ${token}`, ...(tenant ? { "X-Tenant-Id": tenant } : {}) },
      cache: "no-store",
    });
  } catch {
    return NextResponse.json({ error: t("We couldn't connect to the server.") }, { status: 502 });
  }
  if (!res.ok) {
    const cuerpo = (await res.json().catch(() => ({}))) as { error?: { message?: string } | string };
    const mensaje = typeof cuerpo.error === "string" ? cuerpo.error : cuerpo.error?.message;
    return NextResponse.json({ error: textoDeLaApi(mensaje ?? t("Couldn't export.")) }, { status: res.status });
  }
  return new NextResponse(await res.text(), {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="facturacion.csv"',
      "Cache-Control": "no-store",
      "X-Export-Truncated": res.headers.get("x-export-truncated") ?? "0",
    },
  });
}
