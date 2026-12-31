import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { ListPage } from "@/components/templates/list-page";
import { apiFetch, getBusinessTimezone } from "@/lib/api/server";
import type { GestorEnCampo } from "@/lib/cobranza/en-campo";

import { EquipoEnVivo } from "./_components/equipo-en-vivo";
import { t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("In the field") };
}

/** Gestores en campo en vivo (HU-COB-11): primera carga en el servidor; luego el cliente sondea cada 30 s. */
export default async function EnCampoPage() {
  const [res, zona] = await Promise.all([apiFetch<GestorEnCampo[]>("/pack/cobranza/collectors/live"), getBusinessTimezone()]);
  const header = {
    title: t("In the field"),
    description: t("Where each collector with an open workday is and how long ago they reported. Updates on its own every 30 seconds."),
    helpSection: "cobranza",
  };
  if (!res.ok) {
    return (
      <ListPage header={header}>
        <ErrorDeCarga titulo={t("Couldn't load the field team")} detalle={res.error} />
      </ListPage>
    );
  }
  return (
    <ListPage header={header}>
      <EquipoEnVivo inicial={res.data} zona={zona} />
    </ListPage>
  );
}
