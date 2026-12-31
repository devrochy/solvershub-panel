import Link from "next/link";

import { SeccionFicha } from "@/app/(app)/connections/_components/seccion-ficha";
import { ChecklistProduccion } from "@/components/domain/checklist-produccion";
import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/api/server";
import type { ConnectionProduction } from "@/lib/api/types";
import { fichaDePestana } from "@/lib/conexion-ficha-servidor";
import { t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Production") };
}

/**
 * Producción de la cuenta de Meta (HU-CONN-07, CON-17): lo que le falta para atender clientes
 * reales, revisado con sus credenciales. En prueba, «Pasar a producción» es la acción principal.
 */
export default async function ProduccionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ficha = await fichaDePestana(id, "produccion");
  const metaId = ficha?.conexion.meta_connection_id;
  if (!metaId) return null;
  const res = await apiFetch<ConnectionProduction>(`/admin/meta/connections/${metaId}/production`);
  if (!res.ok) {
    return (
      <SeccionFicha titulo={t("Production")}>
        {res.status === 404 ? (
          <ErrorDeCarga titulo={t("We couldn't find this number's Meta account")} />
        ) : (
          <ErrorDeCarga titulo={t("Couldn't check production")} detalle={res.error} />
        )}
      </SeccionFicha>
    );
  }
  const data = res.data;
  const prueba = data.environment === "sandbox";

  return (
    <SeccionFicha
      titulo={prueba ? t("In trial") : t("In production")}
      descripcion={
        prueba
          ? t("The account is in Meta's test environment: it only serves test numbers. This is what it needs to serve real customers.")
          : t("The account serves real customers. This is what Meta asks to keep it that way.")
      }
      acciones={
        <>
          <Button asChild variant="ghost">
            <Link href="/connections/requirements">{t("Meta requirements")}</Link>
          </Button>
          {prueba && (
            <Button asChild variant="accent">
              <Link href={`/connections/${id}/production/go-live`}>{t("Move to production")}</Link>
            </Button>
          )}
        </>
      }
    >
      <ChecklistProduccion connectionId={metaId} endpoint={`/api/meta/connections/${metaId}/production`} initial={data} />
    </SeccionFicha>
  );
}
