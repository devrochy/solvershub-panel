"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, FileText, RotateCw, Trash2 } from "lucide-react";

import { MenuDeFila } from "@/components/domain/menu-de-fila";

import { AvisoLimiteDePlan } from "@/components/domain/aviso-limite-de-plan";
import { Badge } from "@/components/ui/badge";
import { useConfirm } from "@/components/ui/confirm";
import { DataTable, type Column } from "@/components/ui/data-table";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { Dropzone } from "@/components/ui/dropzone";
import type { KnowledgeDocument } from "@/lib/api/types";
import {
  archivoAdmitido,
  detalleDeDocumento,
  estadoDeDocumento,
  hayEnProceso,
  INTERVALO_DE_REVISION_MS,
  MAX_BYTES,
  motivoDeFalla,
  TIPOS_ACEPTADOS,
} from "@/lib/conocimiento";
import { usePolling } from "@/lib/conversaciones/en-vivo";
import { useFormato } from "@/components/shell/formato";
import { esLimiteDePlan } from "@/lib/plan-limite";
import { toast } from "@/lib/toast-store";
import { t } from "@/lib/i18n";

type Respuesta = { error?: string; code?: string };

/**
 * Documentos de la habilidad «Conocimiento» en la pestaña «Lo que sabe» (HU-AOS-49): los documentos del negocio con los
 * que responde. Se suben acá; el worker los procesa (en cola → procesando → listo) y la lista se
 * revisa sola mientras haya alguno en proceso.
 */
export function ConocimientoDelAgente({
  agenteId,
  nombre,
  documentos: iniciales,
  puedeEscribir,
  onCantidad,
}: {
  agenteId: string;
  nombre: string;
  documentos: KnowledgeDocument[];
  puedeEscribir: boolean;
  /** Avisa cuántos documentos hay, para el resumen de la tarjeta de la habilidad. */
  onCantidad?: (n: number) => void;
}) {
  const { fechaHora } = useFormato();
  const [documentos, setDocumentos] = useState(iniciales);
  const [subiendo, setSubiendo] = useState(0);
  const [limite, setLimite] = useState<string | null>(null);
  const confirmar = useConfirm();
  const base = `/api/agent-knowledge/${agenteId}/documents`;

  const recargar = useCallback(
    async (senal?: AbortSignal) => {
      const res = await fetch(base, { cache: "no-store", signal: senal });
      if (res.ok) setDocumentos((await res.json()) as KnowledgeDocument[]);
    },
    [base],
  );
  useEffect(() => onCantidad?.(documentos.length), [documentos.length, onCantidad]);
  usePolling(recargar, INTERVALO_DE_REVISION_MS, hayEnProceso(documentos) || subiendo > 0);

  async function subir(archivos: File[]) {
    setLimite(null);
    for (const archivo of archivos) {
      setSubiendo((n) => n + 1);
      try {
        const form = new FormData();
        form.set("archivo", archivo, archivo.name);
        const res = await fetch(base, { method: "POST", body: form });
        if (res.ok) {
          toast.success(t("“{name}” is queued for processing.", { name: archivo.name }));
          continue;
        }
        const json = (await res.json().catch(() => ({}))) as Respuesta;
        const mensaje = json.error ?? t("Couldn't upload the file.");
        if (esLimiteDePlan(json.code)) {
          setLimite(mensaje);
          break;
        }
        toast.error(json.code === "documento_duplicado" ? t("“{name}” is already uploaded.", { name: archivo.name }) : mensaje);
      } catch {
        toast.error(t("Couldn't reach the server."));
      } finally {
        setSubiendo((n) => n - 1);
      }
    }
    await recargar();
  }

  async function borrar(doc: KnowledgeDocument) {
    const ok = await confirmar({
      title: t("Delete “{titulo}”?", { titulo: doc.titulo }),
      description: t("{nombre} will stop using it in replies. The file and everything extracted from it will be deleted.", { nombre }),
      confirmLabel: t("Delete document"),
      destructive: true,
    });
    if (!ok) return;
    const res = await fetch(`${base}/${doc.id}`, { method: "DELETE" });
    if (!res.ok) {
      const json = (await res.json().catch(() => ({}))) as Respuesta;
      toast.error(json.error ?? t("Couldn't delete the document."));
      return;
    }
    setDocumentos((actuales) => actuales.filter((d) => d.id !== doc.id));
    toast.success(t("Document deleted."));
  }

  async function reprocesar(doc: KnowledgeDocument) {
    const res = await fetch(`${base}/${doc.id}/reprocess`, { method: "POST" });
    if (!res.ok) {
      const json = (await res.json().catch(() => ({}))) as Respuesta;
      toast.error(json.error ?? t("Couldn't read it again."));
      return;
    }
    toast.success(t("“{titulo}” will be read again in a moment.", { titulo: doc.titulo }));
    await recargar();
  }

  const columnas: Column<KnowledgeDocument>[] = [
    {
      key: "titulo",
      header: t("Document"),
      cell: (d) => (
        <div className="flex flex-col gap-0.5">
          <span className="font-medium text-headline">{d.titulo}</span>
          <span className="text-xs text-text-soft">{detalleDeDocumento(d)}</span>
          {d.pii_detectada > 0 && (
            <span className="flex items-center gap-1 text-xs text-status-warning-fg">
              <AlertTriangle aria-hidden className="h-3 w-3" />
              {t("Seems to contain personal data: don't upload customer lists.")}
            </span>
          )}
        </div>
      ),
    },
    {
      key: "estado",
      header: t("Status"),
      cell: (d) => {
        const estado = estadoDeDocumento(d.estado);
        const motivo = d.estado === "fallido" ? motivoDeFalla(d.error_codigo) : null;
        return (
          <div className="flex flex-col items-start gap-1">
            <Badge variant={estado.tono}>{estado.label}</Badge>
            {motivo && <span className="max-w-xs text-xs text-text-soft">{motivo}</span>}
            {d.desactualizado && (
              <span className="max-w-xs text-xs text-text-soft">{t("It was read with an earlier version: read it again.")}</span>
            )}
          </div>
        );
      },
    },
    { key: "subido", header: t("Uploaded"), cell: (d) => fechaHora(d.created_at) },
    ...(puedeEscribir
      ? [
          {
            key: "acciones",
            header: <span className="sr-only">{t("Actions")}</span>,
            className: "w-14",
            cell: (d: KnowledgeDocument) => (
              <div className="flex justify-end">
                <MenuDeFila etiqueta={t("More actions for “{titulo}”", { titulo: d.titulo })}>
                  {(d.estado === "fallido" || d.desactualizado) && (
                    <DropdownMenuItem icon={<RotateCw aria-hidden className="h-4 w-4" />} onSelect={() => void reprocesar(d)}>
                      {t("Read it again")}
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuItem tone="danger" icon={<Trash2 aria-hidden className="h-4 w-4" />} onSelect={() => void borrar(d)}>
                    {t("Delete document")}
                  </DropdownMenuItem>
                </MenuDeFila>
              </div>
            ),
          } satisfies Column<KnowledgeDocument>,
        ]
      : []),
  ];

  return (
    <div className="flex flex-col gap-4">
      {limite && <AvisoLimiteDePlan mensaje={limite} />}
      {puedeEscribir && (
        <Dropzone
          accept={TIPOS_ACEPTADOS}
          esAdmitido={archivoAdmitido}
          maxBytes={MAX_BYTES}
          disabled={subiendo > 0}
          icono={<FileText aria-hidden className="h-4 w-4 text-text-soft" />}
          label={subiendo > 0 ? t("Uploading…") : t("Drag or choose FAQs, catalogs, or policies")}
          hint={t("PDF with text, DOCX, TXT, or Markdown, up to 20 MB.")}
          onFiles={(archivos) => void subir(archivos)}
          onReject={(motivo) => toast.error(motivo)}
        />
      )}
      <DataTable
        columns={columnas}
        rows={documentos}
        getRowKey={(d) => d.id}
        caption={t("{nombre}'s documents", { nombre })}
        emptyTitle={t("{nombre} doesn't have any documents yet", { nombre })}
        emptyDescription={
          puedeEscribir
            ? t("Upload your FAQs, catalogs, or policies: the agent will use them to reply with your business's information.")
            : t("When someone with permission uploads documents, they'll show up here.")
        }
      />
    </div>
  );
}
