import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { EmptyState } from "@/components/ui/empty-state";
import { apiFetch } from "@/lib/api/server";
import type { QaCatalogo, QaEjecucion } from "@/lib/api/types";

import { EjecucionDePruebas } from "./_components/ejecucion";
import { t } from "@/lib/i18n";

/**
 * Pruebas › Ejecutar (HU-QA-03): lista de pruebas a la izquierda y la ejecución paso a paso a
 * la derecha, con el avance propio y el del ciclo arriba.
 */
export default async function EjecutarPruebasPage() {
  const [catalogo, run, guia] = await Promise.all([
    apiFetch<QaCatalogo>("/admin/qa/catalog?seccion=pruebas"),
    apiFetch<QaEjecucion | null>("/admin/qa/runs/me"),
    apiFetch<QaCatalogo>("/admin/qa/catalog?seccion=datos"),
  ]);
  if (!catalogo.ok) {
    return <ErrorDeCarga titulo={t("We couldn't load the tests")} detalle={catalogo.error} />;
  }
  if (!catalogo.data.ciclo) {
    return (
      <EmptyState
        title={t("There's no test catalog yet")}
        description={t("The catalog is versioned in solvershub-docs (11-pruebas/catalogo.yaml). A platform admin imports it with “agent-core qa importar” and the first cycle opens.")}
      />
    );
  }
  const titulos = Object.fromEntries((guia.ok ? guia.data.items : []).map((i) => [i.slug, i.titulo]));
  return <EjecucionDePruebas catalogo={catalogo.data} inicial={run.ok ? run.data : null} guia={titulos} />;
}
