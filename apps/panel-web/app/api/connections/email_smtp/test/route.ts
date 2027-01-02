import { NextResponse } from "next/server";

import { invalido, responder } from "@/app/api/agent-editor/respuesta";
import { apiFetch } from "@/lib/api/server";
import { t } from "@/lib/i18n";

const TEXTO_DEMASIADAS = () => t("You ran many tests in a row. Wait a moment and try again.");

/**
 * BFF: «Probar conexión» del correo SMTP (HU-CONN-30, HU-CONN-31). El cuerpo lleva la contraseña: se reenvía tal
 * cual, solo con los campos conocidos, y no se registra. Las fallas de la prueba llegan con 200 y `ok: false`; el
 * 429 del límite trae el mismo cuerpo, que `apiFetch` no conserva, así que se reconstruye aquí.
 */
export async function POST(request: Request) {
  const cuerpo = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!cuerpo || typeof cuerpo !== "object" || Array.isArray(cuerpo)) return invalido();
  const { host, port, security, username, password, from_address } = cuerpo;
  const res = await apiFetch("/admin/connections/email_smtp/test", {
    method: "POST",
    body: { host, port, security, username, password, from_address },
  });
  if (!res.ok && res.status === 429) {
    return NextResponse.json({ ok: false, codigo: "demasiadas_pruebas", mensaje: TEXTO_DEMASIADAS() }, { status: 429 });
  }
  return responder(res);
}
