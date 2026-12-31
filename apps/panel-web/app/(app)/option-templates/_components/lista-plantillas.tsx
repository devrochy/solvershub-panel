"use client";

import { useState } from "react";

import { TablaResponsiva } from "@/components/domain/tabla-responsiva";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import type { Column } from "@/components/ui/data-table";
import { PageHeader } from "@/components/ui/page-header";
import type { OpcionesPlantillaResumen } from "@/lib/api/types";
import { useFormato } from "@/components/shell/formato";
import { estadoPlantillaOpcionesLabel } from "@/lib/labels";

import { CrearPlantilla } from "./crear-plantilla";
import { SinBandera } from "./sin-bandera";
import { localizedList, t } from "@/lib/i18n";

const MIGAS = localizedList(() => [{ label: t("Messages"), href: "/messages" }, { label: t("Templates with options") }]);

const hrefDe = (p: OpcionesPlantillaResumen) => `/option-templates/${encodeURIComponent(p.clave)}`;

function Estado({ p }: { p: OpcionesPlantillaResumen }) {
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      <Badge variant={p.estado === "published" ? "success" : p.estado === "retired" ? "warning" : "neutral"}>{estadoPlantillaOpcionesLabel(p.estado)}</Badge>
      {p.tiene_borrador_sin_publicar && p.estado !== "draft" && <Badge variant="info">{t("Unpublished changes")}</Badge>}
    </span>
  );
}

/**
 * Lista de plantillas con opciones del negocio (HU-OPC-06, PLA-04 y PLA-11): nombre, estado y versión vigente; la
 * clave queda dentro de cada plantilla. La fila entera la abre, y en el celular es una fila de un toque.
 */
export function ListaPlantillas({
  plantillas,
  puedeEscribir,
  enlaceActivar,
  banner,
}: {
  plantillas: OpcionesPlantillaResumen[];
  puedeEscribir: boolean;
  /** Enlace al interruptor del negocio, solo para el master: se ofrece si la función no está activada. */
  enlaceActivar?: string | null;
  /** Alerta de plantillas faltantes (servidor), encima de la tabla. */
  banner?: React.ReactNode;
}) {
  const { fechaHora } = useFormato();
  const [banderaApagada, setBanderaApagada] = useState(false);

  const columnas: Column<OpcionesPlantillaResumen>[] = [
    { key: "nombre", header: t("Template"), cell: (p) => <span className="font-medium text-headline">{p.nombre || p.clave}</span> },
    { key: "estado", header: t("Status"), cell: (p) => <Estado p={p} /> },
    { key: "version", header: t("Live version"), cell: (p) => (p.version_vigente === null ? t("Unpublished") : t("Version {version_vigente}", { version_vigente: p.version_vigente })) },
    { key: "actualizada", header: t("Updated||actualizada"), cell: (p) => fechaHora(p.actualizada_en) },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t("Templates with options")}
        helpSection="plantillas_opciones"
        description={t("Messages with buttons: each one does something in your assistant when the customer taps it.")}
        breadcrumbs={MIGAS}
        actions={puedeEscribir && !banderaApagada ? <CrearPlantilla onBanderaApagada={() => setBanderaApagada(true)} /> : undefined}
      />
      {banderaApagada ? (
        <SinBandera enlaceActivar={enlaceActivar} />
      ) : (
        <>
          {banner}
          {!puedeEscribir && (
            <p className="rounded-lg bg-surface-2 p-3 text-sm text-body">
              {t("You can view the templates, but only the business owner can create, change and publish them.")}
            </p>
          )}
          {plantillas.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center gap-2 px-6 py-12 text-center">
                <h2 className="font-display text-sh-block text-headline">{t("You don't have templates with options yet")}</h2>
                <p className="max-w-md text-sm text-text-soft">
                  {puedeEscribir
                    ? t("Create the first one: write the message, add up to 10 options and choose what each one does.")
                    : t("When the owner creates one, you'll see it here.")}
                </p>
              </CardContent>
            </Card>
          ) : (
            <TablaResponsiva
              etiqueta={t("Templates with options")}
              caption={t("Templates with options")}
              columns={columnas}
              rows={plantillas}
              getRowKey={(p) => p.clave}
              getRowHref={hrefDe}
              getRowLabel={(p) => t("Open the template {nombre}", { nombre: p.nombre || p.clave })}
              filaCelular={(p) => ({
                titulo: p.nombre || p.clave,
                detalle: p.version_vigente === null ? p.tiene_borrador_sin_publicar && p.estado !== "draft" ? t("{estadoPlantillaOpcionesLabel} · unpublished changes", { estadoPlantillaOpcionesLabel: estadoPlantillaOpcionesLabel(p.estado) }) : estadoPlantillaOpcionesLabel(p.estado) : p.tiene_borrador_sin_publicar && p.estado !== "draft" ? t("{estadoPlantillaOpcionesLabel} · version {version_vigente} · unpublished changes", { estadoPlantillaOpcionesLabel: estadoPlantillaOpcionesLabel(p.estado), version_vigente: p.version_vigente }) : t("{estadoPlantillaOpcionesLabel} · version {version_vigente}", { estadoPlantillaOpcionesLabel: estadoPlantillaOpcionesLabel(p.estado), version_vigente: p.version_vigente }),
                href: hrefDe(p),
              })}
            />
          )}
        </>
      )}
    </div>
  );
}
