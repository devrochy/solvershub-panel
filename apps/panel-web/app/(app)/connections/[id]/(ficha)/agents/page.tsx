import Link from "next/link";

import { AgentesDeConexion, type FilaAgente } from "@/app/(app)/connections/_components/agentes-de-conexion";
import { CoordinadorReceptor } from "@/app/(app)/connections/_components/coordinador-receptor";
import { SeccionFicha } from "@/app/(app)/connections/_components/seccion-ficha";
import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { apiFetch } from "@/lib/api/server";
import type { AgentSummary, Me } from "@/lib/api/types";
import type { components } from "@/lib/api/schema";
import { puedeEditarAgentesDeConexion } from "@/lib/conexion-ficha";
import { fichaDePestana } from "@/lib/conexion-ficha-servidor";
import { versionDeAgente } from "@/lib/conexiones";
import { t, tr } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Agents") };
}

type Instancia = components["schemas"]["ConnectionAgentInstance"];
type AgentPosibles = components["schemas"]["AgentPosibles"];

/**
 * Agentes de la conexión (HU-UX-09): el Coordinador y los especialistas con su rol, prioridad,
 * principal, versión y estado. Solo existe en los canales; las integraciones no llevan agentes.
 */
export default async function AgentesPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ficha = await fichaDePestana(id, "agentes");
  if (!ficha) return null;
  const c = ficha.conexion;
  const [instanciasRes, agentesRes, meRes] = await Promise.all([
    apiFetch<Instancia[]>(`/admin/connections/${id}/agents`),
    apiFetch<AgentSummary[]>("/admin/agents"),
    apiFetch<Me>("/admin/me"),
  ]);
  if (!instanciasRes.ok) {
    return (
      <SeccionFicha titulo={t("Agents")}>
        <ErrorDeCarga titulo={t("Couldn't load the connection's agents")} detalle={instanciasRes.error} />
      </SeccionFicha>
    );
  }
  const puedeEditar = meRes.ok && puedeEditarAgentesDeConexion(meRes.data);
  // La versión que corre sale de la consola (release activa); la instancia trae solo la última publicada.
  const deConsola = new Map([...(c.coordinator ? [c.coordinator] : []), ...c.agents].map((a) => [a.instance_id, a]));
  const filas: FilaAgente[] = instanciasRes.data.map((i) => ({
    instanceId: i.id,
    agentId: i.agent_id,
    name: i.name,
    role: i.role,
    priority: i.priority,
    isDefault: i.is_default,
    enabled: i.enabled,
    version: versionDeAgente(deConsola.get(i.id) ?? { release_version: null, latest_version: i.latest_version }),
  }));
  const yaEstan = new Set(instanciasRes.data.map((i) => i.agent_id));
  const asignables = (agentesRes.ok ? agentesRes.data : [])
    .filter((a) => a.kind !== "core" && a.latest_version != null && a.status !== "retired" && !yaEstan.has(a.id))
    .map((a) => ({ id: a.id, name: a.name }));
  const tieneCoordinador = c.coordinator != null || instanciasRes.data.some((i) => i.role === "core");
  // Sin especialistas atiende el Coordinador (HU-AOS-95): sus habilidades fijas salen de `/posibles`.
  const sinEspecialistas = tieneCoordinador && !instanciasRes.data.some((i) => i.role !== "core" && i.enabled);
  const idCoordinador = c.coordinator?.agent_id ?? instanciasRes.data.find((i) => i.role === "core")?.agent_id;
  const posiblesRes =
    sinEspecialistas && idCoordinador ? await apiFetch<AgentPosibles>(`/admin/agents/${idCoordinador}/posibles`) : null;

  return (
    <SeccionFicha titulo={t("Agents")} descripcion={t("Who serves your customers on this connection.")}>
      {!tieneCoordinador && (
        <p role="note" className="rounded-md border border-status-warning-border bg-status-warning-bg px-4 py-3 text-sm text-headline">
          {t("This connection doesn't have a Coordinator yet: without it you can't add specialists. It's created automatically with the next version.")}
        </p>
      )}
      {sinEspecialistas && (
        <CoordinadorReceptor posibles={posiblesRes?.ok ? posiblesRes.data : null} puedeCrear={puedeEditar} />
      )}
      <AgentesDeConexion
        conexionId={id}
        filas={filas}
        asignables={asignables}
        puedeEditar={puedeEditar}
        tieneCoordinador={tieneCoordinador}
      />
      {puedeEditar && asignables.length === 0 && (
        <p className="text-xs text-text-soft">
          {tr("There are no more published agents to assign. Create or publish one in <0>Agents</0>.", {}, [(dentro) => <Link href="/agents" className="text-link underline-offset-2 hover:underline">{dentro}</Link>])}
        </p>
      )}
    </SeccionFicha>
  );
}
