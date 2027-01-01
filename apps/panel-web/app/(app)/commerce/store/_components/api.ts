import { t } from "@/lib/i18n";
import type { Preparado } from "@/lib/manual-pdf";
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
    return { ok: false, status: res.status, error: json?.error ?? t("Something went wrong. Try again."), code: json?.code, details: json?.details, fields: json?.fields };
  } catch {
    return { ok: false, status: 0, error: t("Couldn't reach the server.") };
  }
}

/** Sube un logo y trae los colores que tiene. No cambia la tienda: eso pasa al guardarla o al elegir una propuesta. */
export async function subirLogo(archivo: File): Promise<Respuesta<{ logo: string; colores: string[] }>> {
  const form = new FormData();
  form.append("archivo", archivo);
  const res = await fetch("/api/pack/commerce/tienda/logo", { method: "POST", body: form }).catch(() => null);
  const json = await res?.json().catch(() => null);
  if (res?.ok && json?.logo) return { ok: true, data: { logo: json.logo, colores: json.colores ?? [] } };
  const e = json?.error;
  return { ok: false, status: res?.status ?? 0, error: (typeof e === "string" ? e : e?.message) ?? t("Couldn't upload the logo.") };
}

/** Manda las páginas de un manual de marca: su texto o sus hojas, nunca el PDF. */
export async function subirManual<T>(huella: string, { modo, paginas, hojas }: Preparado, clave: string, creditos: number): Promise<Respuesta<T>> {
  const form = new FormData();
  form.append("datos", JSON.stringify({ huella, modo, paginas }));
  form.append("clave", clave);
  form.append("confirmo_creditos", String(creditos));
  hojas.forEach((h, i) => form.append("hojas", h, `hoja-${i + 1}.jpg`));
  const res = await fetch("/api/pack/commerce/tienda/marca", { method: "POST", body: form }).catch(() => null);
  if (!res) return { ok: false, status: 0, error: t("Couldn't reach the server.") };
  const json = await res.json().catch(() => null);
  if (res.ok) return { ok: true, data: json as T };
  return { ok: false, status: res.status, error: json?.error ?? t("Something went wrong. Try again."), code: json?.code, details: json?.details };
}
