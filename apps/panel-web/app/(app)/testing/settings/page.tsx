import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { EmptyState } from "@/components/ui/empty-state";
import { apiFetch } from "@/lib/api/server";
import type { Me, QaCatalogo } from "@/lib/api/types";

import { Checklist } from "../_components/checklist";
import { EntornoDeLaLista } from "../_components/entornos";
import { t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Test environment") };
}

/** Pruebas › Entornos › Test (HU-QA-03): lo que falta en el entorno de test. */
export default async function ConfigurarTestPage() {
  const [catalogo, me] = await Promise.all([apiFetch<QaCatalogo>("/admin/qa/catalog?seccion=test"), apiFetch<Me>("/admin/me")]);
  const rol = me.ok ? me.data.role : "";
  return (
    <div className="flex flex-col gap-4">
      <EntornoDeLaLista actual="test" />
      {!catalogo.ok ? (
        <ErrorDeCarga titulo={t("We couldn't load the test list")} detalle={catalogo.error} />
      ) : catalogo.data.items.length === 0 ? (
        <EmptyState title={t("Nothing to set up in test")} description={t("The imported catalog has no test setup items.")} />
      ) : (
        <Checklist
          items={catalogo.data.items}
          editable={rol === "master" || rol === "tester"}
          aviso={t("What's missing in the test environment to run every test. It doesn't reset with each cycle.")}
        />
      )}
    </div>
  );
}
