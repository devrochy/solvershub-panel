import { MissingTemplatesBanner } from "@/components/domain/missing-templates-banner";
import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { PageHeader } from "@/components/ui/page-header";
import { apiFetch } from "@/lib/api/server";
import type { Me, OpcionesPlantillaResumen } from "@/lib/api/types";
import { enlaceAlInterruptor } from "@/lib/opciones-directas-bandera";
import { esBanderaApagada, puedeEscribirOpciones } from "@/lib/plantillas-opciones";

import { ListaPlantillas } from "./_components/lista-plantillas";
import { SinBandera } from "./_components/sin-bandera";
import { localizedList, t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Templates with options") };
}

const MIGAS = localizedList(() => [{ label: t("Messages"), href: "/messages" }, { label: t("Templates with options") }]);

export default async function PlantillasConOpcionesPage() {
  const [res, me] = await Promise.all([
    apiFetch<{ plantillas: OpcionesPlantillaResumen[] }>("/plantillas-opciones"),
    apiFetch<Me>("/admin/me"),
  ]);

  const enlaceActivar = me.ok ? enlaceAlInterruptor(me.data) : null;

  if (!res.ok) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title={t("Templates with options")} breadcrumbs={MIGAS} />
        {esBanderaApagada(res) ? (
          <SinBandera enlaceActivar={enlaceActivar} />
        ) : (
          <ErrorDeCarga titulo={t("We couldn't load the templates")} detalle={res.error} />
        )}
      </div>
    );
  }

  return (
    <ListaPlantillas
      plantillas={res.data.plantillas}
      puedeEscribir={me.ok && puedeEscribirOpciones(me.data)}
      enlaceActivar={enlaceActivar}
      banner={<MissingTemplatesBanner enLaPagina="opciones" />}
    />
  );
}
