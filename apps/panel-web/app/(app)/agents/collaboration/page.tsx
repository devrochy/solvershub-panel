import { EditorDePermisos } from "@/app/(app)/agents/collaboration/_components/editor-de-permisos";
import { ProbarFrase } from "@/app/(app)/agents/collaboration/_components/probar-frase";
import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { PageHeader } from "@/components/ui/page-header";
import { apiFetch } from "@/lib/api/server";
import type { AgentSummary, ConnectionsConsole, Graph, Me } from "@/lib/api/types";
import { desdeEnlaces, puedeEditarPermisos } from "@/lib/colaboracion";
import { t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Collaboration") };
}

const DESCRIPCION =
  () => t("Who can hand the conversation to, delegate to, or consult whom, and which agent each message reaches.");

/**
 * Colaboración entre agentes (HU-AOS-26): los permisos como lista accesible (con mapa opcional de
 * solo lectura) y «Probar una frase» contra el router de cada conexión.
 */
export default async function ColaboracionPage() {
  const [grafo, agentesRes, meRes, consola] = await Promise.all([
    apiFetch<Graph>("/admin/a2a/graph"),
    apiFetch<AgentSummary[]>("/admin/agents"),
    apiFetch<Me>("/admin/me"),
    apiFetch<ConnectionsConsole>("/admin/connections/console?page=1&page_size=100"),
  ]);
  if (!grafo.ok || !agentesRes.ok) {
    const error = !grafo.ok ? grafo.error : !agentesRes.ok ? agentesRes.error : "";
    return (
      <div className="flex flex-col gap-8">
        <PageHeader title={t("Collaboration")} description={DESCRIPCION()} helpSection="agents" />
        <ErrorDeCarga titulo={t("We couldn't load the permissions between agents")} detalle={error} />
      </div>
    );
  }
  const puedeEditar = meRes.ok && puedeEditarPermisos(meRes.data);
  // Solo los especialistas activos colaboran (el Coordinador reparte; nadie lo llama).
  const especialistas = agentesRes.data
    .filter((a) => a.kind === "specialist" && a.status === "active")
    .map((a) => ({ id: a.id, name: a.name || a.key }))
    .sort((a, b) => a.name.localeCompare(b.name, "es"));
  const nombresPorKey = Object.fromEntries(agentesRes.data.map((a) => [a.key, a.name || a.key]));
  // «Probar una frase» necesita ver las conexiones; sin ese permiso no se muestra.
  const conexiones = consola.ok
    ? consola.data.items.filter((c) => c.conversational).map((c) => ({ id: c.id, label: c.label || c.channel }))
    : null;

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title={t("Collaboration")}
        description={DESCRIPCION()}
        helpSection="agents"
      />

      <section aria-labelledby="permisos" className="flex flex-col gap-3">
        <div>
          <h2 id="permisos" className="font-display text-lg font-semibold text-headline">
            {t("Permissions between agents")}
          </h2>
          <p className="text-sm text-soft">
            {t("Changes apply when you publish the next version of each connection.")}
          </p>
        </div>
        <EditorDePermisos
          agentes={especialistas}
          iniciales={desdeEnlaces(grafo.data.links)}
          puedeEditar={puedeEditar}
        />
      </section>

      {conexiones && (
        <section aria-labelledby="probar" className="flex flex-col gap-3">
          <div>
            <h2 id="probar" className="font-display text-lg font-semibold text-headline">
              {t("Test a phrase")}
            </h2>
            <p className="text-sm text-soft">
              {t("Type what a customer would say and see which agent would handle it with the active version, and why. Nothing is sent or spent.")}
            </p>
          </div>
          <ProbarFrase conexiones={conexiones} nombresPorKey={nombresPorKey} />
        </section>
      )}
    </div>
  );
}
