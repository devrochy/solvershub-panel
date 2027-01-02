/**
 * Cliente del backend agent-core (lado servidor).
 *
 * El panel es un BFF: el navegador nunca ve el token. El token opaco de sesión
 * vive en una cookie `httpOnly` (`panel_session`) que setea `/api/session`, y aquí
 * se reenvía como `Authorization: Bearer` a la API `/api/v1` (ADR-0077).
 */
import { cookies } from "next/headers";

import { respuestaDeLaApi, textoDeLaApi } from "@/lib/api/idioma";
import { mensajeDeValidacion } from "@/lib/api/validacion";
import { t } from "@/lib/i18n";

export const API_BASE = (process.env.AGENT_CORE_API_URL ?? "http://localhost:8000").replace(
  /\/$/,
  "",
);

export const SESSION_COOKIE = "panel_session";
export const TENANT_COOKIE = "panel_tenant";

export type ApiResult<T> =
  | {
      ok: true;
      status: number;
      data: T;
      /** Total sin paginar, si la API lo manda en `X-Total-Count` (listas con forma de arreglo). */
      total?: number;
    }
  | {
      ok: false;
      status: number;
      error: string;
      code?: string;
      fields?: Record<string, string>;
      /** Estado real que la API adjunta al error (`error.details`), p. ej. los bloqueos de un 409. */
      details?: Record<string, unknown>;
    };

type FetchOptions = {
  token?: string | null;
  /** Override del tenant activo (default: cookie `panel_tenant`). */
  tenant?: string | null;
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
  /** Cabeceras extra (p. ej. `Idempotency-Key`, HU-CRM-06). */
  headers?: Record<string, string>;
};

export async function apiFetch<T>(path: string, opts: FetchOptions = {}): Promise<ApiResult<T>> {
  const store = await cookies();
  const token = opts.token ?? store.get(SESSION_COOKIE)?.value ?? null;
  const tenant = opts.tenant !== undefined ? opts.tenant : (store.get(TENANT_COOKIE)?.value ?? null);

  let res: Response;
  try {
    res = await fetch(`${API_BASE}/api/v1${path}`, {
      method: opts.method ?? "GET",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(tenant ? { "X-Tenant-Id": tenant } : {}),
        ...(opts.headers ?? {}),
      },
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
      cache: "no-store",
    });
  } catch {
    return { ok: false, status: 502, error: t("Couldn't reach the backend.") };
  }

  if (res.status === 204) return { ok: true, status: 204, data: undefined as T };

  const json = (await res.json().catch(() => null)) as
    | { error?: { code?: string; message?: string; fields?: unknown; details?: unknown }; detail?: unknown }
    | T
    | null;

  if (!res.ok) {
    const cuerpo = json as
      | { error?: { code?: string; message?: string; fields?: unknown; details?: unknown }; detail?: unknown }
      | null;
    const error = cuerpo?.error;
    // 422 de FastAPI: `detail` con mensajes en inglés; se traduce a qué campos revisar.
    const message =
      (error?.message ? sinNombreInterno(textoDeLaApi(error.message), error.message, opts.method) : null) ??
      (res.status === 422 ? mensajeDeValidacion(cuerpo?.detail) : `Error ${res.status}`);
    return {
      ok: false,
      status: res.status,
      error: message,
      ...(typeof error?.code === "string" ? { code: error.code } : {}),
      // Errores por campo (HU-FWK-08): el formulario los muestra junto a cada campo.
      ...(camposDeError(error?.fields) ? { fields: camposDeError(error?.fields) } : {}),
      ...(esObjeto(error?.details) ? { details: error.details } : {}),
    };
  }
  const total = Number(res.headers.get("X-Total-Count"));
  return {
    ok: true,
    status: res.status,
    data: respuestaDeLaApi(path, json as T),
    ...(res.headers.get("X-Total-Count") !== null && Number.isInteger(total) && total >= 0 ? { total } : {}),
  };
}

/** «Sin permiso para la sección 'pack_x:y'.» trae el nombre interno de la sección: se dice en palabras. */
function sinNombreInterno(texto: string, original: string, metodo: FetchOptions["method"]): string {
  if (!/^Sin permiso para la sección '/.test(original)) return texto;
  return metodo && metodo !== "GET"
    ? t("You don't have permission to change this. Ask whoever manages the business for access.")
    : t("You don't have access to this section");
}

function esObjeto(valor: unknown): valor is Record<string, unknown> {
  return !!valor && typeof valor === "object" && !Array.isArray(valor);
}

/** `fields` del error de la API como `{campo: mensaje}` de textos, o undefined. */
function camposDeError(fields: unknown): Record<string, string> | undefined {
  if (!fields || typeof fields !== "object" || Array.isArray(fields)) return undefined;
  const salida = Object.fromEntries(
    Object.entries(fields as Record<string, unknown>).flatMap(([k, v]) =>
      typeof v === "string" ? [[k, textoDeLaApi(v)]] : [],
    ),
  ) as Record<string, string>;
  return Object.keys(salida).length > 0 ? salida : undefined;
}

export async function getSessionToken(): Promise<string | null> {
  return (await cookies()).get(SESSION_COOKIE)?.value ?? null;
}

/**
 * Zona horaria del negocio activo (ADR-0201). Sale de `/admin/me`, que ya trae las preferencias
 * del negocio para cualquier cuenta con acceso (no exige la sección `settings`). Default Bogotá.
 */
export async function getBusinessTimezone(): Promise<string> {
  const res = await apiFetch<{ timezone?: string }>("/admin/me");
  if (res.ok && res.data?.timezone) return res.data.timezone;
  return "America/Bogota";
}

/** Moneda del negocio activo (HU-UI-01). Default `COP` si no se puede leer. */
export async function getBusinessCurrency(): Promise<string> {
  const res = await apiFetch<{ currency?: string }>("/admin/me");
  if (res.ok && res.data?.currency) return res.data.currency;
  return "COP";
}
