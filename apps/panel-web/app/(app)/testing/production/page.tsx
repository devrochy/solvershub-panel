import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { EmptyState } from "@/components/ui/empty-state";
import { apiFetch } from "@/lib/api/server";
import type { Me, QaCatalogo } from "@/lib/api/types";

import { Checklist } from "../_components/checklist";
import { EntornoDeLaLista } from "../_components/entornos";
import { t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Going to production") };
}

/** Pruebas › Entornos › Producción (HU-QA-03): lo que hay que validar antes del corte. Lo marca el master. */
export default async function PasoAProduccionPage() {
  const [catalogo, me] = await Promise.all([apiFetch<QaCatalogo>("/admin/qa/catalog?seccion=prod"), apiFetch<Me>("/admin/me")]);
  const esMaster = me.ok && me.data.role === "master";
  return (
    <div className="flex flex-col gap-4">
      <EntornoDeLaLista actual="prod" />
      {!catalogo.ok ? (
        <ErrorDeCarga titulo={t("We couldn't load the production list")} detalle={catalogo.error} />
      ) : catalogo.data.items.length === 0 ? (
        <EmptyState title={t("Nothing to check before production")} description={t("The imported catalog has no going-to-production items.")} />
      ) : (
        <Checklist
          items={catalogo.data.items}
          editable={esMaster}
          aviso={
            esMaster
              ? t("Settings, variables, and accounts to check before going to production.")
              : t("Settings, variables, and accounts to check before going to production. Only the platform admin marks them.")
          }
        />
      )}
    </div>
  );
}
