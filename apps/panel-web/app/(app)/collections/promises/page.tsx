import { PromiseStatus } from "@/app/(app)/collections/promises/_components/promise-status";
import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { SeccionPlegada } from "@/components/domain/cobranza/seccion-plegada";
import { StatusBadge } from "@/components/domain/status-badge";
import { ListPage } from "@/components/templates/list-page";
import { Contador } from "@/components/ui/contador";
import { EmptyState } from "@/components/ui/empty-state";
import { apiFetch, getBusinessTimezone } from "@/lib/api/server";
import {
  TITULO_DE_GRUPO,
  agruparPromesas,
  cuandoEs,
  fechaDeHoy,
  type GrupoDeAgenda,
  type PromesaDeAgenda,
} from "@/lib/cobranza/agenda";
import { puedeEscribirCobranza } from "@/lib/cobranza/permisos";
import { PROMESA_STATUS, loQueCubre, quienPacto } from "@/lib/cobranza/presentacion";
import { formatCop } from "@/lib/format";
import { t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Promises") };
}

const ORDEN: GrupoDeAgenda[] = ["vencidas", "hoy", "semana", "despues"];

function FilaDePromesa({ promesa: p, cuando, puedeEditar }: { promesa: PromesaDeAgenda; cuando?: string; puedeEditar: boolean }) {
  const detalle = [cuando, loQueCubre(p.alcance, p.tipo), t("Agreed by {quienPacto}", { quienPacto: quienPacto(p.creado_por) })].filter(Boolean).join(" · ");
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-border-soft py-3 first:border-t-0">
      <div className="flex min-w-0 flex-col">
        <span className="truncate text-sm font-medium text-headline">{p.cliente}</span>
        <span className="text-xs text-text-soft">{detalle}</span>
      </div>
      <div className="flex items-center gap-3 max-sm:w-full max-sm:justify-between">
        <span className="text-sm font-medium tabular-nums text-headline">{formatCop(p.valor_prometido)}</span>
        {p.estado !== "pendiente" && <StatusBadge value={p.estado} map={PROMESA_STATUS} />}
        {puedeEditar && <PromiseStatus promiseId={p.id} estado={p.estado} cliente={p.cliente} />}
      </div>
    </li>
  );
}

export default async function PromisesPage({
  searchParams,
}: {
  searchParams: Promise<{ estado?: string }>;
}) {
  const sp = await searchParams;
  const [res, zona, puedeEditar] = await Promise.all([
    apiFetch<PromesaDeAgenda[]>("/pack/cobranza/promises"),
    getBusinessTimezone(),
    puedeEscribirCobranza("promesas"),
  ]);
  const header = { title: t("Promises"), description: t("Promises to pay from the agent and collectors."), helpSection: "cobranza" };
  if (!res.ok) {
    return (
      <ListPage header={header}>
        <ErrorDeCarga titulo={t("Couldn't load the promises")} detalle={res.error} />
      </ListPage>
    );
  }

  const hoy = fechaDeHoy(zona);
  const { grupos, decididas } = agruparPromesas(res.data, hoy);
  const conPendientes = ORDEN.filter((grupo) => grupos[grupo].length > 0);

  return (
    <ListPage header={header}>
      {res.data.length === 0 && (
        <div className="rounded-lg border border-border-soft bg-surface">
          <EmptyState title={t("No promises")} description={t("When the agent agrees on a promise, it'll appear here with its date.")} />
        </div>
      )}
      {res.data.length > 0 && conPendientes.length === 0 && (
        <p className="rounded-lg border border-border-soft bg-surface px-4 py-3 text-sm text-body">{t("No pending promises.")}</p>
      )}
      {conPendientes.map((grupo) => (
        <section key={grupo} aria-labelledby={`grupo-${grupo}`} className="rounded-lg border border-border-soft bg-surface px-5 py-4">
          <div className="flex items-center gap-2 pb-1">
            <h2 id={`grupo-${grupo}`} className="font-display text-sh-block text-headline">
              {TITULO_DE_GRUPO[grupo]}
            </h2>
            <Contador
              valor={grupos[grupo].length}
              tono={grupo === "vencidas" ? "alerta" : "normal"}
              etiqueta={grupos[grupo].length === 1 ? t("{length} promise", { length: grupos[grupo].length }) : t("{length} promises", { length: grupos[grupo].length })}
            />
          </div>
          <ul>
            {grupos[grupo].map((p) => (
              <FilaDePromesa key={p.id} puedeEditar={puedeEditar} promesa={p} cuando={grupo === "hoy" ? undefined : cuandoEs(p.fecha_prometida, hoy)} />
            ))}
          </ul>
        </section>
      ))}
      {decididas.length > 0 && (
        <SeccionPlegada
          titulo={t("Kept and broken")}
          conteo={decididas.length}
          abierta={sp.estado === "cumplida" || sp.estado === "incumplida"}
        >
          <ul>
            {decididas.map((p) => (
              <FilaDePromesa key={p.id} puedeEditar={puedeEditar} promesa={p} cuando={cuandoEs(p.fecha_prometida, hoy)} />
            ))}
          </ul>
        </SeccionPlegada>
      )}
    </ListPage>
  );
}
