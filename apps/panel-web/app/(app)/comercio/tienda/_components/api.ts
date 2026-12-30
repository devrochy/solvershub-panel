import type { Errores } from "@/lib/tienda";

export type Respuesta<T> = { ok: true; data: T } | { ok: false; status: number; error: string; code?: string; details?: unknown; fields?: Errores };

/** Una petición a la API de la tienda por el BFF de packs. */
export async function pedir<T>(metodo: "GET" | "POST" | "PUT", ruta: string, cuerpo?: unknown): Promise<Respuesta<T>> {
  try {
    const res = await fetch(`/api/pack/commerce/tienda${ruta}`, {
      method: metodo,
      ...(cuerpo === undefined ? {} : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo) }),
    });
    const json = await res.json().catch(() => null);
    if (res.ok) return { ok: true, data: json as T };
    return { ok: false, status: res.status, error: json?.error ?? "Algo salió mal. Inténtalo de nuevo.", code: json?.code, details: json?.details, fields: json?.fields };
  } catch {
    return { ok: false, status: 0, error: "No se pudo contactar el servidor." };
  }
}
