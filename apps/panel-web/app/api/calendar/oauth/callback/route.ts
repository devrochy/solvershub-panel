import { NextResponse } from "next/server";
import { cookies } from "next/headers";

import { API_BASE, SESSION_COOKIE, TENANT_COOKIE } from "@/lib/api/server";
import { OAUTH_COOKIES, destinoDeLaApi, stateValido } from "@/lib/calendario/oauth";
import { publicUrl } from "@/lib/public-url";

/**
 * BFF: retorno del OAuth de Google del pack Calendario (HU-CAL-07, ADR-0093).
 *
 * Google redirige acá (es la URI registrada en Google Cloud Console). Si el `state` es el
 * de este navegador, se reenvía a la API con la sesión y el negocio del panel: la API lo
 * valida también contra el negocio, guarda los tokens en la conexión y responde un 302.
 * De ese 302 se toma solo la ruta (el host es el del panel) y las cookies que borra.
 */
export async function GET(request: Request) {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value ?? null;
  const tenant = store.get(TENANT_COOKIE)?.value ?? null;
  if (!token) {
    // Sin sesión no se procesa el código: se vuelve a entrar y se reintenta.
    return NextResponse.redirect(publicUrl(request, "/login"));
  }

  const { search, searchParams } = new URL(request.url);
  if (!stateValido(searchParams.get("state"), store.get("oauth_state")?.value)) {
    const salida = NextResponse.redirect(publicUrl(request, "/calendar?google=error"));
    for (const name of OAUTH_COOKIES) salida.cookies.delete(name);
    return salida;
  }

  const oauthCookies = OAUTH_COOKIES.flatMap((name) => {
    const value = store.get(name)?.value;
    return value ? [`${name}=${value}`] : [];
  }).join("; ");

  let res: Response;
  try {
    res = await fetch(
      `${API_BASE}/api/v1/pack/calendar/oauth/callback${search}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          ...(tenant ? { "X-Tenant-Id": tenant } : {}),
          ...(oauthCookies ? { Cookie: oauthCookies } : {}),
        },
        redirect: "manual",
        cache: "no-store",
      },
    );
  } catch {
    return NextResponse.redirect(publicUrl(request, "/calendar?google=error"));
  }

  const location = res.headers.get("location");
  if (res.status >= 300 && res.status < 400 && location) {
    const salida = NextResponse.redirect(publicUrl(request, destinoDeLaApi(location) ?? "/calendar?google=error"));
    for (const cookie of res.headers.getSetCookie?.() ?? []) {
      salida.headers.append("set-cookie", cookie);
    }
    return salida;
  }
  return NextResponse.redirect(publicUrl(request, "/calendar?google=error"));
}
