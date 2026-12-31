import Link from "next/link";

import { MenuPlantilla, SyncTemplatesButton } from "@/app/(app)/connections/_components/meta/templates/template-actions";
import { NewTemplateDialog } from "@/app/(app)/connections/_components/meta/templates/new-template-dialog";
import { PlantillasTwilioSeccion } from "@/app/(app)/connections/_components/twilio/plantillas-twilio-seccion";
import { SeccionFicha } from "@/app/(app)/connections/_components/seccion-ficha";
import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { TablaResponsiva } from "@/components/domain/tabla-responsiva";
import { Badge } from "@/components/ui/badge";
import { type Column } from "@/components/ui/data-table";
import { apiFetch } from "@/lib/api/server";
import { fichaDePestana } from "@/lib/conexion-ficha-servidor";
import {
  calidadNumeroLabel,
  categoriaPlantillaMetaLabel,
  estadoPlantillaMetaLabel,
  idiomaLabel,
  rechazoPlantillaMetaLabel,
} from "@/lib/labels";
import { t as texto, tr } from "@/lib/i18n";

export function generateMetadata() {
  return { title: texto("Templates") };
}

type TemplateItem = {
  id: string;
  name: string;
  language: string;
  category: string | null;
  status: string;
  quality_score: string | null;
  rejected_reason: string | null;
};

const TONO_ESTADO: Record<string, "success" | "warning" | "danger" | "neutral"> = {
  APPROVED: "success",
  PENDING: "warning",
  IN_APPEAL: "warning",
  PAUSED: "warning",
  REJECTED: "danger",
  DISABLED: "danger",
};

/**
 * Plantillas de WhatsApp de la cuenta (rediseñada en CON-12): estado, categoría e idioma en
 * palabras, el motivo de un rechazo debajo y Eliminar en el menú de la fila. «Traer de Meta» es
 * secundaria; la acción principal es crear una. En WhatsApp vía Twilio las plantillas son de la conexión (HU-CONN-14).
 */
export default async function TemplatesPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ficha = await fichaDePestana(id, "plantillas");
  if (ficha?.tipo === "whatsapp_twilio") return <PlantillasTwilioSeccion connectionId={id} activa={ficha.conexion.active} />;
  const connectionId = ficha?.conexion.meta_connection_id;
  if (!connectionId) return null;
  const puedeEditar = ficha.consola.can_edit;
  const res = await apiFetch<{
    templates: TemplateItem[];
    sync_error: string | null;
    at_limit: boolean;
  }>(`/admin/meta/connections/${connectionId}/templates`);
  if (!res.ok) {
    return (
      <SeccionFicha titulo={texto("Templates")}>
        <ErrorDeCarga titulo={texto("Couldn't load the templates")} detalle={res.error} />
      </SeccionFicha>
    );
  }
  const { templates, sync_error, at_limit } = res.data;

  const estado = (t: TemplateItem) => (
    <div className="flex flex-col items-start gap-1">
      <Badge variant={TONO_ESTADO[t.status] ?? "neutral"}>{estadoPlantillaMetaLabel(t.status)}</Badge>
      {rechazoPlantillaMetaLabel(t.rejected_reason) && (
        <span className="text-xs text-status-danger-fg">{rechazoPlantillaMetaLabel(t.rejected_reason)}</span>
      )}
    </div>
  );
  const menu = (t: TemplateItem) =>
    puedeEditar ? <MenuPlantilla connectionId={connectionId} templateId={t.id} nombre={t.name} /> : null;

  const columns: Column<TemplateItem>[] = [
    { key: "nombre", header: texto("Template"), cell: (t) => <span className="font-medium text-headline">{t.name}</span> },
    { key: "estado", header: texto("Status"), cell: estado },
    { key: "categoria", header: texto("Category"), cell: (t) => <span className="text-body">{categoriaPlantillaMetaLabel(t.category)}</span> },
    { key: "idioma", header: texto("Language"), cell: (t) => <span className="text-body">{idiomaLabel(t.language)}</span> },
    {
      key: "calidad",
      header: texto("Quality"),
      info: texto("How Meta rates the template based on how your customers respond."),
      className: "max-lg:hidden",
      cell: (t) => <span className="text-body">{t.quality_score ? calidadNumeroLabel(t.quality_score) : "—"}</span>,
    },
    {
      key: "acciones",
      header: <span className="sr-only">{texto("Actions")}</span>,
      align: "right",
      className: "w-10",
      cell: menu,
    },
  ];

  return (
    <SeccionFicha
      titulo={texto("Templates")}
      descripcion={
        <>
          {tr("The messages Meta approves for writing to a customer outside the conversation. The ones sent automatically are in <0>Event notifications</0> and <1>Templates with options</1>.", {}, [(dentro) => <Link className="text-link underline-offset-4 hover:underline" href="/templates/events">{dentro}</Link>, (dentro) => <Link className="text-link underline-offset-4 hover:underline" href="/option-templates">{dentro}</Link>])}
        </>
      }
      acciones={
        <>
          <SyncTemplatesButton connectionId={connectionId} />
          {puedeEditar && <NewTemplateDialog connectionId={connectionId} />}
        </>
      }
    >
      {(sync_error || at_limit) && (
        <div role="status" className="rounded-md border border-status-warning-border bg-status-warning-bg px-4 py-3 text-sm text-headline">
          {at_limit && <p>{texto("The account reached the maximum number of templates Meta allows. Delete the ones you no longer use.")}</p>}
          {sync_error && <p>{texto("Meta replied with a warning while pulling them: {sync_error}", { sync_error })}</p>}
        </div>
      )}

      <TablaResponsiva
        etiqueta={texto("WhatsApp templates")}
        columns={columns}
        rows={templates}
        getRowKey={(t) => t.id}
        emptyTitle={texto("No templates yet")}
        emptyDescription={texto("Create the first one or pull them from Meta if you already have them in WhatsApp Manager.")}
        filaCelular={(t) => ({
          titulo: t.name,
          detalle: `${estadoPlantillaMetaLabel(t.status)} · ${categoriaPlantillaMetaLabel(t.category)} · ${idiomaLabel(t.language)}${rechazoPlantillaMetaLabel(t.rejected_reason) ? ` · ${rechazoPlantillaMetaLabel(t.rejected_reason)}` : ""}`,
          accion: menu(t),
        })}
      />
    </SeccionFicha>
  );
}
