import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { API_BASE, SESSION_COOKIE, TENANT_COOKIE } from "@/lib/api/server";
import { t } from "@/lib/i18n";

/**
 * BFF del código QR de una cuenta de transferencia (HU-PAG-09). El BFF genérico de packs
 * (`app/api/pack/[...path]`) lee el cuerpo como JSON y rompería el multipart de la subida, así que el QR tiene su
 * ruta: PUT reenvía el archivo tal cual (solo el campo `file`), GET y DELETE reenvían sin cuerpo. Conserva
 * `{error: {message, code}}` de la API para que el panel muestre el motivo (formato, muy_grande, vacio).
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function reenviar(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!UUID.test(id)) return NextResponse.json({ error: { message: t("Invalid request.") } }, { status: 400 });

  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value ?? null;
  const tenant = store.get(TENANT_COOKIE)?.value ?? null;
  if (!token) return NextResponse.json({ error: { message: t("Session required.") } }, { status: 401 });

  let body: FormData | undefined;
  if (request.method === "PUT") {
    const recibido = await request.formData().catch(() => null);
    const archivo = recibido?.get("file");
    if (!recibido || !(archivo instanceof Blob)) {
      return NextResponse.json({ error: { message: t("Choose an image for the QR code."), code: "vacio" } }, { status: 400 });
    }
    body = new FormData();
    body.set("file", archivo, archivo instanceof File ? archivo.name : "qr");
  }

  let res: Response;
  try {
    res = await fetch(`${API_BASE}/api/v1/pack/payments/types/${id}/qr`, {
      method: request.method,
      // Sin Content-Type: el multipart lleva su propio boundary.
      headers: { Authorization: `Bearer ${token}`, ...(tenant ? { "X-Tenant-Id": tenant } : {}) },
      body,
      cache: "no-store",
    });
  } catch {
    return NextResponse.json({ error: { message: t("Couldn't reach the backend.") } }, { status: 502 });
  }
  if (res.status === 204) return new NextResponse(null, { status: 204 });
  const json = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  return NextResponse.json(json ?? {}, { status: res.status });
}

export const GET = reenviar;
export const PUT = reenviar;
export const DELETE = reenviar;
