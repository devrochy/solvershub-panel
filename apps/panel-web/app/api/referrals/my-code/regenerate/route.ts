import { CLAVE_DE_IDEMPOTENCIA } from "@/app/api/feedback/proxy";
import { invalido, responder } from "@/app/api/agent-editor/respuesta";
import { apiFetch } from "@/lib/api/server";
import type { ReferidosMiCodigo } from "@/lib/api/types";
import { t } from "@/lib/i18n";

/**
 * BFF de «regenerar mi código» (SPEC-55, HU-REF-11): retira el código y crea otro. La API exige
 * `Idempotency-Key`: la misma clave devuelve el mismo código nuevo, así un reintento por red no
 * regenera dos veces. Sin cuerpo: el negocio sale de la sesión.
 */
export async function POST(request: Request) {
  const clave = request.headers.get("Idempotency-Key")?.trim() ?? "";
  if (!CLAVE_DE_IDEMPOTENCIA.test(clave)) return invalido(t("The idempotency key is missing."));
  return responder(
    await apiFetch<ReferidosMiCodigo>("/referidos/mi-codigo/regenerar", { method: "POST", headers: { "Idempotency-Key": clave } }),
  );
}
