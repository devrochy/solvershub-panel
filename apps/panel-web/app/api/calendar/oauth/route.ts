import { NextResponse } from "next/server";
import { cookies } from "next/headers";

import { API_BASE, SESSION_COOKIE, TENANT_COOKIE } from "@/lib/api/server";
import { DESTINO_DE_CALENDARIO, destinoDeCalendario, esAutorizacionDeGoogle } from "@/lib/calendario/oauth";
import { publicUrl } from "@/lib/public-url";
import { t } from "@/lib/i18n";

/** BFF: arranca el OAuth de Google del pack Calendario (redirige a Google). */
export async function GET(request: Request) {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value ?? null;
  const tenant = store.get(TENANT_COOKIE)?.value ?? null;
  // Solo se vuelve a las pantallas del panel que conectan una cuenta.
  const next = destinoDeCalendario(new URL(request.url).searchParams.get("next")) ?? DESTINO_DE_CALENDARIO;
  // HU-CAL-08: reconectar una cuenta concreta (la API valida que sea del negocio).
  const conexion = new URL(request.url).searchParams.get("connection_id") ?? "";
  const extra = /^[0-9a-f-]{36}$/i.test(conexion) ? `&connection_id=${conexion}` : "";
  const volver = (codigo: string) => {
    const url = publicUrl(request, next);
    url.searchParams.set("google", codigo);
    return NextResponse.redirect(url);
  };
  if (!token) {
    return NextResponse.json({ error: t("Session required.") }, { status: 401 });
  }

  let res: Response;
  try {
    res = await fetch(
      `${API_BASE}/api/v1/pack/calendar/oauth/start?next=${encodeURIComponent(next)}${extra}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          ...(tenant ? { "X-Tenant-Id": tenant } : {}),
        },
        redirect: "manual",
        cache: "no-store",
      },
    );
  } catch {
    return volver("error");
  }

  if (res.status >= 300 && res.status < 400) {
    const location = res.headers.get("location");
    if (location) {
      if (!esAutorizacionDeGoogle(location)) return volver("error");
      const salida = NextResponse.redirect(location);
      // La cookie del start (destino de vuelta) la emite la API: se reenvía.
      for (const cookie of res.headers.getSetCookie?.() ?? []) {
        salida.headers.append("set-cookie", cookie);
      }
      return salida;
    }
  }
  return volver("not_configured");
}
