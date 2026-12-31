import Link from "next/link";

import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { TablaResponsiva } from "@/components/domain/tabla-responsiva";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { type Column } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { apiFetch } from "@/lib/api/server";
import type { Me } from "@/lib/api/types";
import { categoriaPlantillaMetaLabel, idiomaLabel } from "@/lib/labels";
import {
  destinosDe,
  enlaceAPlantillasDeConexion,
  estadoDeCelda,
  origenesDe,
  origenesDeTodas,
  proveedorLabel,
  type ConexionDePlantillas,
  type FilaDePlantilla,
  type MatrizPlantillas,
} from "@/lib/plantillas-negocio";

import { AvisosSinPlantillaPorConexion } from "./_components/avisos-sin-plantilla";
import { CopiarPlantilla, CopiarTodas } from "./_components/copiar-plantillas";
import { t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("WhatsApp templates") };
}

/**
 * Las plantillas del negocio en todas sus conexiones de WhatsApp (HU-CONN-21): cada plantilla una vez (nombre e
 * idioma) con su estado en cada conexión de Meta y de Twilio. WhatsApp aprueba cada plantilla por cuenta, así que
 * desde aquí se copian las aprobadas a las conexiones donde faltan. Crear, editar o borrar sigue en la pestaña
 * Plantillas de cada conexión.
 */
export default async function PlantillasDelNegocio() {
  const [res, me] = await Promise.all([apiFetch<MatrizPlantillas>("/admin/whatsapp-templates"), apiFetch<Me>("/admin/me")]);
  const header = (
    <PageHeader
      title={t("WhatsApp templates")}
      description={t("Messages that WhatsApp approves for writing outside the 24-hour window. Each connection needs its own approved copy.")}
      breadcrumbs={[{ label: t("Messages"), href: "/messages" }, { label: t("WhatsApp templates") }]}
    />
  );
  if (!res.ok) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        <ErrorDeCarga titulo={t("We couldn't load the templates")} detalle={res.error} />
      </div>
    );
  }
  const matriz = res.data;
  const conexiones = matriz.conexiones;
  const escribe = me.ok && (me.data.role === "master" || me.data.permissions?.connections === "write");
  const destinables = conexiones.filter((c) => c.destinable);

  if (conexiones.length === 0) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        <EmptyState
          title={t("You don't have a WhatsApp with templates yet")}
          description={t("Connect a WhatsApp number from Meta or through Twilio to create and copy templates.")}
          action={
            <Button asChild variant="accent">
              <Link href="/connections">{t("Go to Connections")}</Link>
            </Button>
          }
        />
      </div>
    );
  }

  const celda = (fila: FilaDePlantilla, c: ConexionDePlantillas) => {
    const x = fila.celdas[c.clave];
    if (!x) return null;
    const e = estadoDeCelda(x.estado);
    return (
      <div className="flex flex-col items-start gap-1">
        <Badge variant={e.tono}>{e.label}</Badge>
        {x.distinta && <span className="text-xs text-status-warning-fg">{t("With different text")}</span>}
        {x.motivo && x.estado !== "aprobada" && <span className="text-xs text-text-soft">{x.motivo}</span>}
      </div>
    );
  };
  const accion = (fila: FilaDePlantilla) =>
    escribe ? (
      <CopiarPlantilla
        nombre={fila.nombre}
        idioma={fila.idioma}
        origenes={origenesDe(fila, conexiones)}
        destinos={destinosDe(fila, conexiones)}
        conexiones={conexiones}
      />
    ) : null;

  const columns: Column<FilaDePlantilla>[] = [
    {
      key: "plantilla",
      header: t("Template"),
      cell: (f) => (
        <span className="flex min-w-0 flex-col">
          <span className="font-medium text-headline">{f.nombre}</span>
          <span className="text-xs text-text-soft">
            {idiomaLabel(f.idioma)} · {categoriaPlantillaMetaLabel(f.categoria)}
          </span>
          <span className="line-clamp-2 text-xs text-text-soft">{f.cuerpo}</span>
        </span>
      ),
    },
    ...conexiones.map(
      (c): Column<FilaDePlantilla> => ({
        key: c.clave,
        header: (
          <Link href={enlaceAPlantillasDeConexion(c)} className="flex flex-col hover:underline">
            <span>{c.etiqueta}</span>
            <span className="text-xs font-normal text-text-soft">
              {c.sandbox ? `${proveedorLabel(c.proveedor)} · Sandbox` : !c.activa ? t("{proveedorLabel} · Paused", { proveedorLabel: proveedorLabel(c.proveedor) }) : proveedorLabel(c.proveedor)}
            </span>
          </Link>
        ),
        cell: (f) => celda(f, c),
      }),
    ),
    { key: "acciones", header: <span className="sr-only">{t("Actions")}</span>, align: "right", cell: accion },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t("WhatsApp templates")}
        description={t("Messages that WhatsApp approves for writing outside the 24-hour window. Each connection needs its own approved copy.")}
        breadcrumbs={[{ label: t("Messages"), href: "/messages" }, { label: t("WhatsApp templates") }]}
        actions={
          escribe && destinables.length > 0 ? (
            <CopiarTodas origenes={origenesDeTodas(matriz)} destinos={destinables} conexiones={conexiones} />
          ) : undefined
        }
      />
      <AvisosSinPlantillaPorConexion matriz={matriz} />
      {conexiones.some((c) => c.sandbox) && (
        <p role="status" className="rounded-md border border-status-info-border bg-status-info-bg px-4 py-3 text-sm text-headline">
          {t("The Twilio Sandbox only uses its pre-approved templates: it doesn't accept copies.")}
        </p>
      )}
      <TablaResponsiva
        etiqueta={t("WhatsApp templates by connection")}
        columns={columns}
        rows={matriz.filas}
        getRowKey={(f) => `${f.nombre}/${f.idioma}`}
        emptyTitle={t("No templates yet")}
        emptyDescription={t("Create them in a connection's Templates tab, then copy them to the others from here.")}
        filaCelular={(f) => ({
          titulo: `${f.nombre} · ${idiomaLabel(f.idioma)}`,
          detalle: conexiones
            .map((c) => {
              const x = f.celdas[c.clave];
              return x ? (x.distinta ? t("{etiqueta}: {label} (different text)", { etiqueta: c.etiqueta, label: estadoDeCelda(x.estado).label }) : `${c.etiqueta}: ${estadoDeCelda(x.estado).label}`) : null;
            })
            .filter(Boolean)
            .join(" · "),
          accion: accion(f),
        })}
      />
    </div>
  );
}
