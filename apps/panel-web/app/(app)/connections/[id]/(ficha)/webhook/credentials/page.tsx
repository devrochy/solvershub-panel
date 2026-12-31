import { SeccionFicha } from "@/app/(app)/connections/_components/seccion-ficha";
import { CredencialesConexion } from "@/components/domain/credenciales-conexion";
import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { apiFetch } from "@/lib/api/server";
import { fichaDePestana } from "@/lib/conexion-ficha-servidor";
import type { CampoCredencial } from "@/lib/conexiones";
import { t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Account details") };
}

/** Datos de registro de la cuenta de Meta; los secretos se revelan con contraseña (antes `meta/[id]/credenciales`). */
export default async function CredencialesMetaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ficha = await fichaDePestana(id, "webhook");
  const metaId = ficha?.conexion.meta_connection_id;
  if (!metaId) return null;
  const res = await apiFetch<{ fields: CampoCredencial[] }>(`/admin/meta/connections/${encodeURIComponent(metaId)}/credentials`);

  return (
    <SeccionFicha
      titulo={t("Meta account details")}
      descripcion={t("The account was connected with these details. To show a secret we ask for your password; it hides itself again.")}
    >
      {res.ok ? (
        <CredencialesConexion
          campos={res.data.fields}
          revealUrl={`/api/meta/connections/${encodeURIComponent(metaId)}/credentials/reveal`}
        />
      ) : (
        <ErrorDeCarga titulo={t("Couldn't load the account details")} detalle={res.error} />
      )}
    </SeccionFicha>
  );
}
