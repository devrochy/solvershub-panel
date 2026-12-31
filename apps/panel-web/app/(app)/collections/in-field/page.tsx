import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { ListPage } from "@/components/templates/list-page";
import { apiFetch, getBusinessTimezone } from "@/lib/api/server";
import type { GestorEnCampo } from "@/lib/cobranza/en-campo";

import { EquipoEnVivo } from "./_components/equipo-en-vivo";

export const metadata = { title: "En campo" };

/** Gestores en campo en vivo (HU-COB-11): primera carga en el servidor; luego el cliente sondea cada 30 s. */
export default async function EnCampoPage() {
  const [res, zona] = await Promise.all([apiFetch<GestorEnCampo[]>("/pack/cobranza/collectors/live"), getBusinessTimezone()]);
  const header = {
    title: "En campo",
    description: "Dónde está cada gestor con la jornada abierta y hace cuánto reportó. Se actualiza sola cada 30 segundos.",
    helpSection: "cobranza",
  };
  if (!res.ok) {
    return (
      <ListPage header={header}>
        <ErrorDeCarga titulo="No se pudo cargar el equipo en campo" detalle={res.error} />
      </ListPage>
    );
  }
  return (
    <ListPage header={header}>
      <EquipoEnVivo inicial={res.data} zona={zona} />
    </ListPage>
  );
}
