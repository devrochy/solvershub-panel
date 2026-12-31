import { NextResponse } from "next/server";

import { apiFetch } from "@/lib/api/server";
import { t } from "@/lib/i18n";

const PATHS: Record<string, string> = {
  password: "password",
  grant: "grant",
  revoke: "revoke",
  link: "link",
  // Desvincular de un negocio: `POST /admin/collaborators/{id}/unlink` con `{tenant: <slug>}`
  // (mismo cuerpo que `link`, sin rol). Lo agrega agent-core en `fix/p0-seguridad-pruebas`.
  unlink: "unlink",
  // Grilla de permisos (HU-UI-10): `POST /admin/collaborators/{id}/permissions` con
  // `{permissions: {sección → none|read|write}, tenant}`.
  permissions: "permissions",
  toggle: "toggle",
  // Baja lógica de la cuenta (ADR-0198): `{reason?}`. No borra el historial.
  delete: "delete",
  // Reactiva la MISMA cuenta eliminada: `{tenant?}`. Solo master o el dueño que la dio de baja.
  reactivate: "reactivate",
  // Quitar un rol de pack en el negocio activo (agent-core#870): `{value: "pack_cobranza:gestor"}`.
  // La cuenta vuelve a la política de Colaborador; el pack conserva sus registros y carteras.
  quitar_rol_de_pack: "pack-roles/revoke",
};

/** BFF: acciones sobre una cuenta (contraseña, permisos, vínculo, baja/reactivación, activar, rol de pack). */
export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const body = (await request.json().catch(() => null)) as
    | ({ action?: string } & Record<string, unknown>)
    | null;
  const action = body?.action ?? "";
  const segment = PATHS[action];
  if (!segment) {
    return NextResponse.json({ error: t("Invalid action.") }, { status: 400 });
  }

  const payload = { ...(body ?? {}) };
  delete payload.action;
  const res = await apiFetch(`/admin/collaborators/${id}/${segment}`, {
    method: "POST",
    body: action === "toggle" ? undefined : payload,
  });
  if (!res.ok) {
    return NextResponse.json({ error: res.error }, { status: res.status });
  }
  return NextResponse.json({ ok: true });
}
