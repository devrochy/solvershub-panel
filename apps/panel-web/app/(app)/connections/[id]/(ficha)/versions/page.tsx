import { notFound } from "next/navigation";

import { SeccionFicha } from "@/app/(app)/connections/_components/seccion-ficha";
import { ListaDeVersiones } from "@/app/(app)/connections/[id]/(ficha)/versions/_components/lista-de-versiones";
import { PruebaConUnaParte } from "@/app/(app)/connections/[id]/(ficha)/versions/_components/prueba-con-una-parte";
import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { apiFetch } from "@/lib/api/server";
import type { CanaryState, Evaluation, Me, ReleaseSummary } from "@/lib/api/types";
import { fichaDePestana } from "@/lib/conexion-ficha-servidor";
import { estadoDe, puedeOperarVersiones } from "@/lib/versiones";
import { t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Versions") };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Candidatas cuya medición se lee al abrir (las más nuevas): el resto se mide desde la tarjeta.
const MAX_MEDICIONES = 3;

/**
 * Versiones de una conexión (HU-AOS-27): la activa con «Volver a la anterior», las candidatas con
 * sus diferencias, el estado de las pruebas automáticas y «Publicar a todos» / «Probar con una
 * parte» / «Detener», la prueba en curso con su comparación (HU-AOS-32) y el historial.
 */
export default async function VersionesPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  // `fichaDePestana` también responde 404 si la conexión no tiene esta pestaña.
  const [releases, , meRes, pruebaRes] = await Promise.all([
    apiFetch<ReleaseSummary[]>(`/admin/connections/${id}/releases?limit=50`),
    fichaDePestana(id, "versiones"),
    apiFetch<Me>("/admin/me"),
    apiFetch<CanaryState | null>(`/admin/connections/${id}/canary`),
  ]);
  if (!releases.ok) {
    if (releases.status === 404) notFound();
    return (
      <SeccionFicha titulo={t("Versions")}>
        <ErrorDeCarga titulo={t("Couldn't load the versions")} detalle={releases.error} />
      </SeccionFicha>
    );
  }
  const puedeOperar = meRes.ok && puedeOperarVersiones(meRes.data);
  const prueba = pruebaRes.ok ? pruebaRes.data : null;
  const activa = releases.data.find((r) => r.active) ?? null;
  const candidatas = releases.data
    .filter((r) => estadoDe(r, activa?.number ?? null) === "candidata")
    .slice(0, MAX_MEDICIONES);
  const mediciones = Object.fromEntries(
    await Promise.all(
      candidatas.map(async (r) => {
        const ev = await apiFetch<Evaluation>(`/admin/connections/${id}/releases/${r.id}/evaluation`);
        return [r.id, ev.ok ? ev.data : null] as const;
      }),
    ),
  );

  return (
    <SeccionFicha
      titulo={t("Versions")}
      descripcion={t("Every change to your agents creates a version. Review what changes, test it and publish it, or go back to the previous one.")}
    >
      {prueba && <PruebaConUnaParte conexionId={id} prueba={prueba} puedeOperar={puedeOperar} />}
      <ListaDeVersiones
        conexionId={id}
        versiones={releases.data}
        mediciones={mediciones}
        puedeOperar={puedeOperar}
        puedeProbar={puedeOperar}
        hayPrueba={prueba !== null}
      />
    </SeccionFicha>
  );
}
