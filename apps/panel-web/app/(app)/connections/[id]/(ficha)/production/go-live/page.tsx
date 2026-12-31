import { PasarAProduccion } from "@/app/(app)/connections/_components/meta/pasar-a-produccion";
import { SeccionFicha } from "@/app/(app)/connections/_components/seccion-ficha";
import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { apiFetch } from "@/lib/api/server";
import type { components } from "@/lib/api/schema";
import { fichaDePestana } from "@/lib/conexion-ficha-servidor";
import { t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Move to production") };
}

type PromotionState = components["schemas"]["PromotionState"];

/** Paso de Producción: del número de prueba al real con la app propia de Meta (antes `meta/[id]/pasar-a-produccion`). */
export default async function PasarAProduccionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ficha = await fichaDePestana(id, "produccion");
  const metaId = ficha?.conexion.meta_connection_id;
  if (!metaId) return null;
  const res = await apiFetch<PromotionState>(`/admin/meta/connections/${encodeURIComponent(metaId)}/promotion`);

  return (
    <SeccionFicha
      titulo={t("Move to production")}
      descripcion={t("From the test number to your real number, with your own Meta app. Four steps.")}
    >
      {res.ok ? (
        <PasarAProduccion estado={res.data} />
      ) : (
        <ErrorDeCarga titulo={t("Couldn't load the connection")} detalle={res.error} />
      )}
    </SeccionFicha>
  );
}
