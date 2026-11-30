import { responder } from "@/app/api/agent-editor/respuesta";
import { apiFetch } from "@/lib/api/server";

/** BFF: catálogo de proveedores de correo SMTP (HU-CONN-29). Solo lectura y sin secretos. */
export async function GET() {
  const res = await apiFetch("/admin/connections/email-providers");
  return responder(res);
}
