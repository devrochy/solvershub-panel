import { ExternalLink, FileText } from "lucide-react";

import type { FeedbackAdjuntoMaster } from "@/lib/api/types";
import { tamano, urlDeAdjunto } from "@/lib/feedback-revision";
import { t } from "@/lib/i18n";

/**
 * Evidencia de un reporte: vista previa de las imágenes y de los PDF. Los sirve el BFF desde el mismo
 * origen con una URL firmada nueva en cada pedido, así no vencen aunque la página lleve rato abierta.
 */
export function AdjuntosDeReporte({ reporteId, adjuntos }: { reporteId: string; adjuntos: FeedbackAdjuntoMaster[] }) {
  if (adjuntos.length === 0) return <p className="text-sm text-text-soft">{t("The report has no attachments.")}</p>;
  return (
    <div className="flex flex-col gap-3">
      <ul className="grid gap-4 sm:grid-cols-2">
        {adjuntos.map((a, i) => {
          const nombre = a.nombre_original?.trim() || t("Attachment {i}", { i: i + 1 });
          const esPdf = a.mimetype === "application/pdf";
          const url = urlDeAdjunto(reporteId, a.id);
          return (
            <li key={a.id} className="flex flex-col gap-2 rounded-md border border-border-soft bg-surface p-3">
              {esPdf ? (
                <iframe src={url} title={t("Preview of {nombre}", { nombre })} className="h-72 w-full rounded-sm border border-border-soft bg-bg-deep" />
              ) : (
                <a href={url} target="_blank" rel="noreferrer" className="block">
                  {/* eslint-disable-next-line @next/next/no-img-element -- evidencia privada servida por el BFF */}
                  <img src={url} alt={t("Screenshot: {nombre}", { nombre })} className="max-h-72 w-full rounded-sm border border-border-soft bg-bg-deep object-contain" />
                </a>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="flex min-w-0 items-center gap-1 text-body">
                  {esPdf && <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden />}
                  <span className="truncate">{nombre}</span>
                  <span className="shrink-0 text-text-soft">· {tamano(a.bytes)}</span>
                </span>
                <a href={url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-link hover:underline">
                  {t("Open||abrir")}
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                  <span className="sr-only">{t("{nombre} in another tab", { nombre })}</span>
                </a>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
