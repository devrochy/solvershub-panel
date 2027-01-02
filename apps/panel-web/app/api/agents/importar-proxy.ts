import { textoDeLaApi } from "@/lib/api/idioma";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { API_BASE, SESSION_COOKIE, TENANT_COOKIE } from "@/lib/api/server";
import { mensajeDeValidacion } from "@/lib/api/validacion";
import { t } from "@/lib/i18n";

/** Ids que viajan en la ruta del BFF: nunca se reenvía otra cosa al backend. */
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * BFF de «Importar datos» (HU-QA-12, SPEC-45): reenvía a `/api/v1/admin/agents/{id}/importar-datos…` con la sesión
 * y el negocio de las cookies. Acepta multipart (el archivo o la foto) o JSON (la precarga editada) y devuelve el
 * CSV tal cual para la plantilla. En error
 * conserva `{error, code}` de la API para que el panel distinga un archivo con errores de uno muy grande.
 */
export async function reenviarImportacion(
  ruta: string,
  init: { method: "GET" | "POST" | "DELETE"; body?: FormData | string },
): Promise<Response> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value ?? null;
  const tenant = store.get(TENANT_COOKIE)?.value ?? null;
  if (!token) return NextResponse.json({ error: t("Session required.") }, { status: 401 });

  let res: Response;
  try {
    res = await fetch(`${API_BASE}/api/v1/admin/agents${ruta}`, {
      method: init.method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(tenant ? { "X-Tenant-Id": tenant } : {}),
        // JSON para la precarga editada (SPEC-45); el multipart lleva su propio boundary.
        ...(typeof init.body === "string" ? { "Content-Type": "application/json" } : {}),
      },
      body: init.body,
      cache: "no-store",
    });
  } catch {
    return NextResponse.json({ error: t("Couldn't reach the backend.") }, { status: 502 });
  }
  if (res.ok && (res.headers.get("content-type") ?? "").startsWith("text/csv")) {
    return new NextResponse(await res.arrayBuffer(), {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": res.headers.get("content-disposition") ?? 'attachment; filename="plantilla.csv"',
        "Cache-Control": "no-store",
      },
    });
  }
  const json = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  if (res.ok) return NextResponse.json(json ?? {}, { status: res.status });
  const error = json?.error && typeof json.error === "object" ? (json.error as Record<string, unknown>) : {};
  const mensaje =
    typeof error.message === "string"
      ? textoDeLaApi(error.message)
      : res.status === 422
        ? mensajeDeValidacion(json?.detail)
        : t("Couldn't complete the action.");
  return NextResponse.json(
    { error: mensaje, ...(typeof error.code === "string" ? { code: error.code } : {}) },
    { status: res.status },
  );
}

export function invalido() {
  return NextResponse.json({ error: t("Invalid request.") }, { status: 400 });
}

/** Del formulario recibido, solo el archivo (y `solo_validas` si se pide): nada más llega a la API. */
export async function cuerpoDeImportacion(request: Request, conSoloValidas: boolean): Promise<FormData | null> {
  const recibido = await request.formData().catch(() => null);
  const archivo = recibido?.get("archivo");
  if (!recibido || !(archivo instanceof Blob)) return null;
  const form = new FormData();
  form.set("archivo", archivo, archivo instanceof File ? archivo.name : "datos.csv");
  if (conSoloValidas && recibido.get("solo_validas") === "true") form.set("solo_validas", "true");
  return form;
}

/** Una foto del catálogo (SPEC-45): solo la imagen viaja a la API. */
export async function cuerpoDeFoto(request: Request): Promise<FormData | null> {
  const recibido = await request.formData().catch(() => null);
  const archivo = recibido?.get("archivo");
  if (!recibido || !(archivo instanceof Blob)) return null;
  const form = new FormData();
  form.set("archivo", archivo, archivo instanceof File ? archivo.name : "foto");
  return form;
}

/** Precarga editada (SPEC-45): solo `filas` ({fila, valores} con textos) y `solo_validas`; nada más llega a la API. */
export async function cuerpoDePrecarga(request: Request): Promise<string | null> {
  const json = (await request.json().catch(() => null)) as { filas?: unknown; solo_validas?: unknown } | null;
  if (!json || !Array.isArray(json.filas) || json.filas.length > 1000) return null;
  const filas: { fila: number; valores: Record<string, string> }[] = [];
  for (const f of json.filas as { fila?: unknown; valores?: unknown }[]) {
    if (!f || !Number.isInteger(f.fila) || !f.valores || typeof f.valores !== "object") return null;
    const valores: Record<string, string> = {};
    for (const [k, v] of Object.entries(f.valores as Record<string, unknown>)) {
      if (typeof v === "string") valores[k] = v;
    }
    filas.push({ fila: f.fila as number, valores });
  }
  return JSON.stringify({ filas, solo_validas: json.solo_validas === true });
}
