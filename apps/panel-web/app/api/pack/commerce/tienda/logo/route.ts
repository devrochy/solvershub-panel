import { NextResponse } from "next/server";

import { UUID, invalido } from "@/app/api/agent-editor/respuesta";
import { reenviarMultipart } from "@/lib/api/multipart";
import { API_BASE, apiFetch } from "@/lib/api/server";
import type { DetalleDeVersion } from "@/lib/tienda";
import { t } from "@/lib/i18n";

/** Ruta de los archivos firmados del backend (`GET /api/v1/files/{token}`, ADR-0085). */
const RUTA_DE_ARCHIVO = /^\/api\/v1\/files\/[A-Za-z0-9._~-]+$/;

/** BFF: sube el logo de la tienda (HU-TDA-11). El proxy genérico de packs solo habla JSON. */
export const POST = (request: Request) => reenviarMultipart(request, "/pack/commerce/tienda/logo");

/**
 * BFF: el logo de una versión (`?version=`), desde el mismo origen del panel: así no vence mientras se edita ni hace
 * falta abrir la CSP. Solo se sigue la ruta de archivos firmados del backend.
 */
export async function GET(request: Request) {
  const version = new URL(request.url).searchParams.get("version") ?? "";
  if (!UUID.test(version)) return invalido();
  const res = await apiFetch<DetalleDeVersion>(`/pack/commerce/tienda/versiones/${version}`);
  if (!res.ok) return NextResponse.json({ error: res.error }, { status: res.status });
  const ruta = URL.parse(res.data.logo_url ?? "")?.pathname ?? "";
  const archivo = RUTA_DE_ARCHIVO.test(ruta) ? await fetch(`${API_BASE}${ruta}`, { cache: "no-store" }).catch(() => null) : null;
  const tipo = archivo?.headers.get("content-type") ?? "";
  if (!archivo?.ok || !archivo.body || !/^image\/(png|jpeg|webp)$/.test(tipo)) {
    return NextResponse.json({ error: t("We couldn't find the logo.") }, { status: 404 });
  }
  return new NextResponse(archivo.body, {
    headers: { "Content-Type": tipo, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" },
  });
}
