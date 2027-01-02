import { cookies } from "next/headers";
import { LayoutGrid, List } from "lucide-react";

import { AgentCard, EstadoDelAgente, loQueHizo, ultimaConversacion, type AgenteDeLaLista } from "@/app/(app)/agents/_components/agent-card";
import { CoordinadorEnLaLista } from "@/components/domain/agentes/coordinador-en-la-lista";
import { AvisoDeReferenciasEnLista } from "@/components/domain/aviso-de-referencias-retiradas";
import { NuevoAgenteBoton } from "@/app/(app)/agents/_components/nuevo-agente-boton";
import { AgentIcon } from "@/components/domain/agent-icon";
import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { RecordarVista } from "@/components/domain/recordar-vista";
import { TablaResponsiva } from "@/components/domain/tabla-responsiva";
import type { Column } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { apiFetch } from "@/lib/api/server";
import type { AgentsOverview, AgentSummary, Me, PlanResponse, RetiredReferencesOut } from "@/lib/api/types";
import { archivadosAlFinal, dondeAtiende, papelDelAgente, puedeEditarAgentes } from "@/lib/agentes";
import { avisoDeTopeDeAgentes } from "@/lib/plan-limite";
import { creditosPorAgenteId } from "@/lib/consumo";
import { formatNumber, formatUsd } from "@/lib/format";
import { tiempoRelativo } from "@/lib/notificaciones/tipos";
import { VISTAS, vistaElegida, vistaEnEnlace } from "@/lib/vista-guardada";
import { t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Agents") };
}

export default async function AgentesPage({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [res, meRes, retiradas, resumenes, plan, sp, jar] = await Promise.all([
    apiFetch<AgentsOverview>("/admin/agents/overview"),
    apiFetch<Me>("/admin/me"),
    // Aviso (HU-AOS-59): sin permiso o sin respuesta, la lista sale igual y sin aviso.
    apiFetch<RetiredReferencesOut>("/admin/agents/retired-references"),
    // El propósito de cada agente y sus créditos del mes (AGT-01): si no responden, la lista sale sin ellos.
    apiFetch<AgentSummary[]>("/admin/agents"),
    apiFetch<PlanResponse>("/admin/plan"),
    searchParams ?? Promise.resolve({} as Record<string, string | string[] | undefined>),
    cookies(),
  ]);
  const guardada = jar.get(VISTAS.agentes.cookie)?.value;
  const vista = vistaElegida("agentes", typeof sp.vista === "string" ? sp.vista : undefined, guardada);
  const enlace = (v: string) => {
    const valor = vistaEnEnlace("agentes", v, guardada);
    return valor ? `/agents?vista=${valor}` : "/agents";
  };
  const header = (acciones?: React.ReactNode) => (
    <PageHeader
      title={t("Agents")}
      description={t("Who's serving your customers and what they did in the last 30 days.")}
      helpSection="agents"
      actions={acciones}
    />
  );
  if (!res.ok) {
    return (
      <div className="flex flex-col gap-6">
        {header()}
        <ErrorDeCarga titulo={t("We couldn't load your agents")} detalle={res.error} />
      </div>
    );
  }
  // El General «virtual» (negocio sin el agente General) solo se muestra si tiene algo que ver.
  const items = archivadosAlFinal(res.data.items.filter((a) => !a.virtual || a.turns > 0));
  const conAviso = new Set(retiradas.ok ? retiradas.data.agents.map((a) => a.agent_id) : []);
  const puedeEditar = meRes.ok && puedeEditarAgentes(meRes.data);
  const coordinador = resumenes.ok ? resumenes.data.find((a) => a.kind === "core" && a.status !== "archived") : undefined;
  const avisoTope = avisoDeTopeDeAgentes(res.data.cuota_agentes);
  const propositos = new Map(resumenes.ok ? resumenes.data.map((a) => [a.id, a.description]) : []);
  const delMes = creditosPorAgenteId(plan.ok ? plan.data.credit : null);
  const verCosto = meRes.ok && meRes.data.role === "master";
  const filas: AgenteDeLaLista[] = items.map((agente) => ({
    agente,
    proposito: (agente.id && propositos.get(agente.id)) || null,
    // Un agente sin consumo en el mes no aparece en el desglose: son 0 créditos si el plan mide.
    creditos: delMes.size > 0 ? (agente.id ? (delMes.get(agente.id) ?? 0) : null) : null,
    verCosto,
    conAviso: Boolean(agente.id && conAviso.has(agente.id)),
  }));

  const columnas: Column<AgenteDeLaLista>[] = [
    {
      key: "agente",
      header: t("Agent"),
      cell: (f) => (
        <span className="flex items-center gap-3">
          <AgentIcon agentKey={f.agente.key} name={f.agente.name} />
          <span className="flex min-w-0 flex-col">
            <span className="font-medium text-headline">{f.agente.name}</span>
            <span className="text-xs text-text-soft">{papelDelAgente(f.agente, f.proposito)}</span>
          </span>
        </span>
      ),
    },
    { key: "estado", header: t("Status"), cell: (f) => <EstadoDelAgente agente={f.agente} /> },
    { key: "donde", header: t("Where it serves"), cell: (f) => dondeAtiende(f.agente.connections) },
    {
      key: "conversaciones",
      header: t("Conversations"),
      info: t("In the last 30 days."),
      align: "right",
      cell: (f) => <span className="tabular-nums">{formatNumber(f.agente.conversations)}</span>,
    },
    ...(filas.some((f) => f.creditos !== null)
      ? [
          {
            key: "creditos",
            header: t("Credits this month"),
            align: "right",
            cell: (f: AgenteDeLaLista) => <span className="tabular-nums">{f.creditos === null ? "—" : formatNumber(Math.round(f.creditos))}</span>,
          } satisfies Column<AgenteDeLaLista>,
        ]
      : []),
    ...(verCosto
      ? [
          {
            key: "costo",
            header: t("Cost"),
            align: "right",
            cell: (f: AgenteDeLaLista) => <span className="tabular-nums">{f.agente.cost_usd === null ? "—" : formatUsd(f.agente.cost_usd, 2)}</span>,
          } satisfies Column<AgenteDeLaLista>,
        ]
      : []),
    { key: "ultima", header: t("Last conversation"), cell: (f) => f.agente.last_activity_at ? tiempoRelativo(f.agente.last_activity_at) : ultimaConversacion(f.agente) },
  ];

  return (
    <div className="flex flex-col gap-6">
      <RecordarVista lista="agentes" vista={vista} />
      {header(
        <>
          {items.length > 0 && (
            <SegmentedControl
              label={t("How to view agents")}
              value={vista}
              options={[
                { value: "cuadricula", label: t("Grid"), icon: <LayoutGrid />, href: enlace("cuadricula") },
                { value: "lista", label: t("List"), icon: <List />, href: enlace("lista") },
              ]}
            />
          )}
          {/* El editor (HU-AOS-24) escribe en `settings`; sin ese permiso el botón no se muestra. */}
          {puedeEditar && <NuevoAgenteBoton aviso={avisoTope} />}
        </>,
      )}

      <AvisoDeReferenciasEnLista avisos={retiradas.ok ? retiradas.data : null} />

      {coordinador && <CoordinadorEnLaLista id={coordinador.id} nombre={coordinador.name} puedeEditar={puedeEditar} />}

      {items.length === 0 ? (
        <EmptyState
          title={t("No agents yet")}
          description={t("Once your business has published agents, you'll see what each one does here.")}
        />
      ) : vista === "lista" ? (
        <TablaResponsiva
          etiqueta={t("Your agents")}
          columns={columnas}
          rows={filas}
          getRowKey={(f) => f.agente.ref}
          getRowHref={(f) => `/agents/${f.agente.ref}`}
          getRowLabel={(f) => t("Open {name}", { name: f.agente.name })}
          caption={t("Your agents")}
          filaCelular={(f) => ({
            inicio: <AgentIcon agentKey={f.agente.key} name={f.agente.name} />,
            titulo: f.agente.name,
            detalle: loQueHizo(f),
            fin: <EstadoDelAgente agente={f.agente} />,
            href: `/agents/${f.agente.ref}`,
          })}
        />
      ) : (
        // Por el ancho de la lista, no de la ventana: con la ayuda abierta al lado queda menos.
        <div className="@container">
          <ul className="grid gap-4 @xl:grid-cols-2 @4xl:grid-cols-3">
            {filas.map((f) => (
              <li key={f.agente.ref} className="flex">
                <AgentCard {...f} />
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
