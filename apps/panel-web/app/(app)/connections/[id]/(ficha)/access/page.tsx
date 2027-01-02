import { AccesoDeConexion, type RechazoReciente } from "@/app/(app)/connections/_components/acceso-de-conexion";
import { SeccionFicha } from "@/app/(app)/connections/_components/seccion-ficha";
import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { apiFetch } from "@/lib/api/server";
import type { components } from "@/lib/api/schema";
import type { Me } from "@/lib/api/types";
import { modoDeAlta, puedeAdministrarAcceso } from "@/lib/acceso-conexion";
import { fichaDePestana } from "@/lib/conexion-ficha-servidor";
import { t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Access") };
}

type Acceso = components["schemas"]["AccesoConexion"];
type Rechazos = components["schemas"]["RechazosRecientes"];

/**
 * Acceso de la conexión (HU-PERS-04, ADR-0228): modo público o restringido, contactos autorizados, código de vínculo
 * (Telegram y QR) y últimos rechazos. El chat web la tiene solo para explicar por qué no se puede restringir.
 */
export default async function AccesoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ficha = await fichaDePestana(id, "acceso");
  if (!ficha) return null;
  const titulo = t("Access");
  const descripcion = t("Who can message this connection.");

  if (modoDeAlta(ficha.tipo) === "ninguno") {
    return (
      <SeccionFicha titulo={titulo} descripcion={descripcion}>
        <AccesoDeConexion
          conexionId={id}
          tipo={ficha.tipo}
          acceso="publico"
          contactos={[]}
          rechazos={[]}
          puedeAdministrar={false}
        />
      </SeccionFicha>
    );
  }

  const [accesoRes, meRes] = await Promise.all([
    apiFetch<Acceso>(`/admin/connections/${id}/access`),
    apiFetch<Me>("/admin/me"),
  ]);
  if (!accesoRes.ok) {
    return (
      <SeccionFicha titulo={titulo} descripcion={descripcion}>
        <ErrorDeCarga titulo={t("Couldn't load the connection's access")} detalle={accesoRes.error} />
      </SeccionFicha>
    );
  }
  // Los rechazos solo importan con la conexión restringida; si no cargan, la pestaña sigue sirviendo.
  let rechazos: RechazoReciente[] = [];
  if (accesoRes.data.acceso === "restringido") {
    const r = await apiFetch<Rechazos>(`/admin/connections/${id}/access/rejections?limit=20`);
    if (r.ok) rechazos = r.data.items;
  }
  return (
    <SeccionFicha titulo={titulo} descripcion={descripcion}>
      <AccesoDeConexion
        conexionId={id}
        tipo={ficha.tipo}
        acceso={accesoRes.data.acceso}
        contactos={accesoRes.data.contactos}
        rechazos={rechazos}
        puedeAdministrar={meRes.ok && puedeAdministrarAcceso(meRes.data)}
      />
    </SeccionFicha>
  );
}
