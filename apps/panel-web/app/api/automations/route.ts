import { NextResponse } from "next/server";

import { apiFetch } from "@/lib/api/server";
import type { AutomatizacionesResponse } from "@/lib/api/types";

/**
 * BFF de la lista de automatizaciones del negocio (HU-CFG-19): el cajón de cada ajuste pide solo las suyas
 * con `?modulo=`. El backend decide qué ve el negocio; aquí solo se reenvía la sesión.
 */
export async function GET(request: Request) {
  const modulo = new URL(request.url).searchParams.get("modulo");
  const consulta = modulo ? `?modulo=${encodeURIComponent(modulo)}` : "";
  const res = await apiFetch<AutomatizacionesResponse>(`/admin/automatizaciones${consulta}`);
  if (!res.ok) return NextResponse.json({ error: { message: res.error } }, { status: res.status });
  return NextResponse.json(res.data);
}
