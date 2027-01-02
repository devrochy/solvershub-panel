"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { CollectorPermissionsDialog } from "@/app/(app)/collections/_components/collector-permissions-dialog";
import { SelectorDeNegocio } from "@/app/(app)/collaborators/_components/selector-de-negocio";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm";
import { Field } from "@/components/ui/field";
import { InputPassword } from "@/components/ui/input-password";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Switch } from "@/components/ui/switch";
import type { CollaboratorItem } from "@/lib/api/types";
import { esDueno, perfilDePack, puedeEliminar, rolDeCuenta, type PerfilDePack } from "@/lib/colaboradores";
import { rolLabel } from "@/lib/labels";
import { useAction } from "@/lib/use-action";
import { localizedList, t } from "@/lib/i18n";

type Accion = "toggle" | "password" | "link" | "unlink" | "delete" | "reactivate" | "quitar_rol_de_pack";

/** POST al BFF de una cuenta, con el formato que espera `useAction`. */
async function enviar(id: string, action: Accion, payload: Record<string, unknown>, success: string) {
  const res = await fetch(`/api/collaborators/${id}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, ...payload }),
  });
  const json = (await res.json().catch(() => ({}))) as { error?: string };
  return { ok: res.ok, status: res.status, error: json.error, success };
}

/**
 * Activar o desactivar el acceso (EQU-04), desde la ficha o el menú de la fila. Desactivar pide
 * confirmación porque corta el acceso enseguida y libera el cupo del plan.
 */
export function useAlternarAcceso(persona: CollaboratorItem) {
  const confirm = useConfirm();
  const { run, pending } = useAction();
  const nombre = persona.nombre || persona.email;

  async function alternar(activar: boolean) {
    if (!activar) {
      const aceptado = await confirm({
        title: t("Deactivate {nombre}'s access", { nombre }),
        description:
          t("They can no longer sign in to the panel, effective immediately, and their permissions stop applying until you reactivate them. Their history stays. This frees up their spot on the plan: to reactivate them you'll need a free spot."),
        confirmLabel: t("Deactivate access"),
        destructive: true,
      });
      if (!aceptado) return false;
    }
    return run(() => enviar(persona.id, "toggle", {}, activar ? t("Access activated.") : t("Access deactivated.")));
  }

  return { alternar, pending };
}

/**
 * Baja lógica de una persona del equipo (ADR-0198). Pide confirmación porque corta el acceso y
 * la saca de Equipo; el historial, los registros de cartera y el Gestor se conservan.
 */
export function useEliminarPersona(persona: CollaboratorItem) {
  const confirm = useConfirm();
  const { run, pending } = useAction();
  const router = useRouter();
  const nombre = persona.nombre || persona.email;

  async function eliminar() {
    const aceptado = await confirm({
      title: t("Remove {nombre} from the team", { nombre }),
      description:
        t("They can no longer sign in to the panel and disappear from the team. Their history and the records they made in portfolios (payments, notes, expenses) are kept. The email isn't reassigned: if they come back, this same account is reactivated."),
      confirmLabel: t("Remove from team"),
      destructive: true,
    });
    if (!aceptado) return false;
    const ok = await run(() => enviar(persona.id, "delete", {}, t("Account deleted.")));
    if (ok) router.replace("/collaborators", { scroll: false });
    return ok;
  }

  return { eliminar, pending };
}

/** Reactiva la MISMA cuenta eliminada, con su correo, historial y perfil de Gestor (ADR-0198). */
export function useReactivarPersona(persona: CollaboratorItem) {
  const confirm = useConfirm();
  const { run, pending } = useAction();
  const router = useRouter();
  const nombre = persona.nombre || persona.email;

  async function reactivar() {
    const aceptado = await confirm({
      title: t("Reactivate {nombre}", { nombre }),
      description:
        t("They can sign in to the panel again and return to their place on the team. Their history, portfolios, and Collections profile remain tied to this same account. Reset their password if they don't remember it."),
      confirmLabel: t("Reactivate account"),
    });
    if (!aceptado) return false;
    const ok = await run(() => enviar(persona.id, "reactivate", {}, t("Account reactivated.")));
    if (ok) router.replace("/collaborators", { scroll: false });
    return ok;
  }

  return { reactivar, pending };
}

/** Qué hace cada rol, para leerlo en la ficha. */
function descripcionDeRol(persona: CollaboratorItem): string {
  if (persona.is_platform_master) return t("Manages the whole platform.");
  if (esDueno(persona)) return t("Sees and changes the whole business.");
  if (persona.role === "tester") return t("Tries out the panel with test data.");
  return t("Uses the panel according to their permissions.");
}

function Bloque({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-sm font-medium text-headline">{titulo}</h3>
      {children}
    </section>
  );
}

const ROLES_VINCULO = localizedList(() => [
  { value: "colaborador", label: t("Collaborator") },
  { value: "owner", label: t("Owner") },
]);

/**
 * Pestaña Acceso de la ficha (EQU-03): si puede entrar, su rol, sus negocios, su perfil de
 * Cobranza y su contraseña. Lo que la sesión no puede hacer no se muestra.
 */
export function AccesoDePersona({
  persona,
  puedeActuar,
  esMaster,
  abrirContrasena = false,
}: {
  persona: CollaboratorItem;
  puedeActuar: boolean;
  esMaster: boolean;
  /** Llega desde «Restablecer la contraseña» del menú de la fila. */
  abrirContrasena?: boolean;
}) {
  const router = useRouter();
  const confirm = useConfirm();
  const { run, pending } = useAction();
  const { alternar, pending: alternando } = useAlternarAcceso(persona);
  const { eliminar, pending: eliminando } = useEliminarPersona(persona);
  const { reactivar, pending: reactivando } = useReactivarPersona(persona);
  const [activa, setActiva] = useState(persona.active);
  const [cambiandoClave, setCambiandoClave] = useState(abrirContrasena);
  const [negocio, setNegocio] = useState<{ slug: string; name: string } | null>(null);
  const [rolVinculo, setRolVinculo] = useState("colaborador");
  const nombre = persona.nombre || persona.email;
  const perfiles = (persona.pack_profiles ?? []).map(perfilDePack);
  const puedeDesvincular = puedeActuar && !persona.is_self;

  async function cambiarAcceso(activar: boolean) {
    setActiva(activar);
    const ok = await alternar(activar);
    if (!ok) setActiva(!activar);
  }

  async function desvincular(link: CollaboratorItem["links"][number]) {
    const aceptado = await confirm({
      title: t("Unlink from {name}", { name: link.name }),
      description:
        t("They'll no longer see that business, and their permissions there stop applying. To return, they'll have to be linked or invited again."),
      confirmLabel: t("Unlink"),
      destructive: true,
    });
    if (!aceptado) return;
    await run(() => enviar(persona.id, "unlink", { tenant: link.slug }, t("Unlinked from {name}.", { name: link.name })));
  }

  /**
   * Quitar el perfil de pack (agent-core#870): p. ej. un colaborador que quedó como gestor de
   * cobranza por error vuelve a la política de Colaborador. Sus registros y carteras se conservan.
   */
  async function quitarPerfil(perfil: PerfilDePack) {
    const carteras = perfil.detalle?.carteras.length ?? 0;
    const aceptado = await confirm({
      title: t("Remove the {etiqueta} profile from {nombre}", { etiqueta: perfil.etiqueta.toLowerCase(), nombre }),
      description: [
        t("They stop using the field app and go back to being a collaborator, with their role's permissions."),
        carteras > 0
          ? (carteras === 1 ? t("They have 1 portfolio assigned: it stays under their name until you reassign it.") : t("They have {carteras} portfolios assigned: they stay under their name until you reassign them.", { carteras }))
          : "",
        t("Their payments and visits are kept. You can give them the profile again later."),
      ]
        .filter(Boolean)
        .join(" "),
      confirmLabel: t("Remove the profile"),
      destructive: true,
    });
    if (!aceptado) return;
    await run(() => enviar(persona.id, "quitar_rol_de_pack", { value: perfil.rol }, t("Profile removed. They're now a collaborator.")));
  }

  function vincular() {
    if (!negocio) return;
    void run(async () => {
      const r = await enviar(persona.id, "link", { tenant: negocio.slug, role: rolVinculo }, t("Linked to {name}.", { name: negocio.name }));
      if (r.ok) setNegocio(null);
      return r;
    });
  }

  async function cambiarClave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = String(new FormData(event.currentTarget).get("password") ?? "");
    const ok = await run(() => enviar(persona.id, "password", { password }, t("Password changed.")));
    if (ok) setCambiandoClave(false);
  }

  if (persona.deleted) {
    return (
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1 rounded-lg border border-border-soft bg-surface-2 p-4">
          <span className="text-sm font-medium text-headline">{t("This account is deleted")}</span>
          <span className="text-xs text-text-soft">
            {t("They can't sign in to the panel. Their history, portfolios, and the records they made are kept.")}
          </span>
        </div>
        {persona.can_reactivate ? (
          <Button
            type="button"
            variant="accent"
            size="sm"
            className="self-start"
            onClick={() => void reactivar()}
            loading={reactivando}
          >
            {t("Reactivate account")}
          </Button>
        ) : (
          <p className="text-xs text-text-soft">{t("A platform administrator can reactivate it.")}</p>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 rounded-lg border border-border-soft bg-surface-2 p-4">
        {puedeActuar && !persona.is_self ? (
          <div className="flex items-center justify-between gap-4">
            <div className="flex min-w-0 flex-col">
              <label htmlFor={`acceso-${persona.id}`} className="text-sm font-medium text-headline">
                {t("Can sign in to the panel")}
              </label>
              <span className="text-xs text-text-soft">{t("If you turn it off, they can no longer sign in, effective immediately. Their history stays.")}</span>
            </div>
            <Switch
              id={`acceso-${persona.id}`}
              checked={activa}
              onCheckedChange={(v) => void cambiarAcceso(v)}
              disabled={alternando}
              aria-label={t("{nombre}'s access to the panel", { nombre })}
            />
          </div>
        ) : (
          <p className="text-sm text-headline">{persona.active ? t("Can sign in to the panel.") : t("Their access is deactivated.")}</p>
        )}
        <div className="flex flex-col border-t border-border-soft pt-3">
          <span className="text-sm font-medium text-headline">{rolDeCuenta(persona)}</span>
          <span className="text-xs text-text-soft">{descripcionDeRol(persona)}</span>
        </div>
      </div>

      <Bloque titulo={t("Businesses")}>
        {persona.links.length === 0 ? (
          <p className="text-sm text-text-soft">{t("Not linked to any business yet.")}</p>
        ) : (
          <ul className="overflow-hidden rounded-lg border border-border-soft">
            {persona.links.map((link) => (
              <li
                key={`${link.slug}-${link.role}`}
                className="flex items-center justify-between gap-3 border-b border-border-soft px-3 py-2 last:border-b-0"
              >
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-sm text-headline">{link.name}</span>
                  <span className="text-xs text-text-soft">{rolLabel(link.role)}</span>
                </span>
                {puedeDesvincular && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => void desvincular(link)}
                    disabled={pending}
                    aria-label={t("Unlink from {name}", { name: link.name })}
                  >
                    {t("Unlink")}
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
        {esMaster && (
          <div className="flex flex-col gap-3 rounded-lg border border-border-soft p-3">
            <span className="text-sm text-headline">{t("Link to another business")}</span>
            <Field label={t("Business")} htmlFor={`vincular-${persona.id}`}>
              <SelectorDeNegocio
                id={`vincular-${persona.id}`}
                label={t("Business")}
                value={negocio?.slug ?? ""}
                nombre={negocio?.name}
                onChange={(slug, name) => setNegocio({ slug, name })}
              />
            </Field>
            <SegmentedControl label={t("Role in that business")} options={ROLES_VINCULO} value={rolVinculo} onChange={setRolVinculo} className="self-start" />
            <Button type="button" variant="outline" size="sm" className="self-start" onClick={vincular} disabled={pending || !negocio}>
              {t("Link")}
            </Button>
          </div>
        )}
      </Bloque>

      {perfiles.length > 0 && (
        <Bloque titulo={t("In Collections")}>
          {perfiles.map((perfil) => (
            <div key={perfil.clave} className="flex flex-col gap-1 text-sm">
              <span className="text-headline">
                {perfil.etiqueta}
                {perfil.detalle?.estatus && <span className="text-text-soft"> · {perfil.detalle.estatus}</span>}
              </span>
              {perfil.detalle && (
                <span className="text-text-soft">
                  {perfil.detalle.carteras.length === 0 ? perfil.detalle.permisos ? t("No portfolios assigned · {activos} of {total} field permissions", { activos: perfil.detalle.permisos.activos, total: perfil.detalle.permisos.total }) : t("No portfolios assigned") : perfil.detalle.permisos ? t("Portfolios: {carteras} · {activos} of {total} field permissions", { carteras: perfil.detalle.carteras.map((c) => c.nombre).join(", "), activos: perfil.detalle.permisos.activos, total: perfil.detalle.permisos.total }) : t("Portfolios: {carteras}", { carteras: perfil.detalle.carteras.map((c) => c.nombre).join(", ") })}
                </span>
              )}
              {perfil.detalle && (
                <span className="flex flex-wrap gap-x-4 gap-y-1">
                  <Link className="text-link hover:underline" href="/collections/collectors">
                    {t("Assign portfolios")}
                  </Link>
                  {perfil.edicion && (
                    <CollectorPermissionsDialog
                      collectorId={perfil.edicion.refId}
                      nombre={nombre}
                      onSaved={() => router.refresh()}
                      trigger={
                        <button
                          type="button"
                          className="text-link hover:underline focus-visible:outline-2 focus-visible:outline-focus"
                          aria-label={t("{nombre}'s field permissions", { nombre })}
                        >
                          {t("Change field permissions")}
                        </button>
                      }
                    />
                  )}
                </span>
              )}
              {puedeActuar && !persona.is_self && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="mt-1 self-start"
                  onClick={() => void quitarPerfil(perfil)}
                  disabled={pending}
                >
                  {t("Remove the {etiqueta} profile", { etiqueta: perfil.etiqueta.toLowerCase() })}
                </Button>
              )}
            </div>
          ))}
        </Bloque>
      )}

      {puedeActuar && (
        <Bloque titulo={t("Password")}>
          {cambiandoClave ? (
            <form onSubmit={(e) => void cambiarClave(e)} className="flex flex-col gap-3">
              <Field
                label={t("New password||nueva-contrasena")}
                htmlFor={`clave-${persona.id}`}
                required
                help={persona.is_self ? t("At least 8 characters.") : t("At least 8 characters. Share it with them yourself: they'll use it to sign in again.")}
              >
                <InputPassword id={`clave-${persona.id}`} name="password" required minLength={8} autoComplete="new-password" autoFocus />
              </Field>
              <div className="flex gap-2">
                <Button type="submit" variant="outline" size="sm" loading={pending}>
                  {t("Change password||la")}
                </Button>
                <Button type="button" variant="ghost" size="sm" onClick={() => setCambiandoClave(false)}>
                  {t("Cancel")}
                </Button>
              </div>
            </form>
          ) : (
            <Button type="button" variant="outline" size="sm" className="self-start" onClick={() => setCambiandoClave(true)}>
              {t("Reset password")}
            </Button>
          )}
        </Bloque>
      )}

      {puedeEliminar(persona) && (
        <Bloque titulo={t("Danger zone")}>
          <p className="text-xs text-text-soft">
            {t("Deleting the account removes their access and takes them off the team. Their history and the records they made in portfolios are kept; the email isn't reassigned.")}
          </p>
          <Button
            type="button"
            variant="danger"
            size="sm"
            className="self-start"
            onClick={() => void eliminar()}
            loading={eliminando}
          >
            {t("Remove from team")}
          </Button>
        </Bloque>
      )}
    </div>
  );
}
