import { CLAVE_DE_IDEMPOTENCIA } from "@/app/api/feedback/proxy";
import { invalido, responder } from "@/app/api/agent-editor/respuesta";
import { apiFetch } from "@/lib/api/server";
import type { Order } from "@/lib/api/types";
import { t } from "@/lib/i18n";

/**
 * BFF de «Nuevo pedido» de mostrador (HU-MOS-01): crea la venta presencial. La API exige
 * `Idempotency-Key`: la misma clave con el mismo contenido devuelve el pedido ya creado (200), así
 * un doble clic o un reintento por red no duplica la venta ni descuenta el stock dos veces.
 * El resto de `/pack/commerce/orders/**` sigue por el BFF genérico de los packs.
 */
export async function POST(request: Request) {
  const clave = request.headers.get("Idempotency-Key")?.trim() ?? "";
  if (!CLAVE_DE_IDEMPOTENCIA.test(clave)) return invalido(t("The idempotency key is missing."));
  const body = await request.json().catch(() => undefined);
  if (body === undefined || typeof body !== "object" || body === null) return invalido();
  return responder(await apiFetch<Order>("/pack/commerce/orders", { method: "POST", body, headers: { "Idempotency-Key": clave } }));
}
