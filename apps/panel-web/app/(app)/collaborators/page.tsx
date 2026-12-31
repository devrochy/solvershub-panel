import { InvitacionesPendientes, type InvitacionPendiente } from "@/app/(app)/collaborators/_components/invitaciones-pendientes";
import { NewCollaboratorDialog } from "@/app/(app)/collaborators/_components/new-collaborator-dialog";
import { TablaDeColaboradores, type FichaAbierta } from "@/app/(app)/collaborators/_components/tabla-de-colaboradores";
import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { PageHeader } from "@/components/ui/page-header";
import { apiFetch } from "@/lib/api/server";
import type { CollaboratorItem, Me } from "@/lib/api/types";
import { esMasterDePlataforma, seccionesOtorgables } from "@/lib/colaboradores";
import { t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Team") };
}

/** «5 personas en tu equipo y 1 invitación pendiente.» (EQU-10) */
function resumenDelEquipo(personas: number, pendientes: number): string {
  const base = personas === 1 ? t("{personas} person on your team", { personas }) : t("{personas} people on your team", { personas });
  if (pendientes === 0) return `${base}.`;
  return pendientes === 1 ? t("{base} and {pendientes} pending invitation.", { base, pendientes }) : t("{base} and {pendientes} pending invitations.", { base, pendientes });
}

function fichaDeLaUrl(params: Record<string, string | string[] | undefined>): FichaAbierta | null {
  const id = typeof params.persona === "string" ? params.persona : "";
  if (!id) return null;
  return { id, pestana: params.pestana === "permisos" ? "permisos" : "acceso", contrasena: params.abrir === "contrasena" };
}

export default async function CollaboratorsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [res, eliminadasRes, meRes, rolesRes, invRes, params] = await Promise.all([
    apiFetch<CollaboratorItem[]>("/admin/collaborators"),
    apiFetch<CollaboratorItem[]>("/admin/collaborators?eliminadas=1"),
    apiFetch<Me>("/admin/me"),
    apiFetch<{ value: string; label: string }[]>("/admin/collaborators/pack-roles"),
    apiFetch<InvitacionPendiente[]>("/admin/invitations/outgoing"),
    searchParams,
  ]);
  // Solo el master gestiona la plataforma: campo de negocio, vincular y crear masters. Un
  // dueño (y un tester, que aquí actúa como dueño) gestiona su negocio activo.
  const esMaster = meRes.ok && esMasterDePlataforma(meRes.data);
  const invitar = <NewCollaboratorDialog packRoles={rolesRes.ok ? rolesRes.data : []} esMaster={esMaster} />;

  if (!res.ok) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title={t("Team")} helpSection="collaborators" actions={invitar} />
        <ErrorDeCarga titulo={t("We couldn't load your team")} detalle={res.error} />
      </div>
    );
  }

  const secciones = seccionesOtorgables(meRes.ok ? meRes.data.permissions : null, esMaster);
  const invitaciones = invRes.ok ? invRes.data : [];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t("Team")}
        description={resumenDelEquipo(res.data.length, invitaciones.length)}
        helpSection="collaborators"
        actions={invitar}
      />
      <InvitacionesPendientes invitaciones={invitaciones} />
      <TablaDeColaboradores
        filas={res.data}
        eliminadas={eliminadasRes.ok ? eliminadasRes.data : []}
        secciones={secciones}
        esMaster={esMaster}
        abierta={fichaDeLaUrl(params)}
      />
    </div>
  );
}
