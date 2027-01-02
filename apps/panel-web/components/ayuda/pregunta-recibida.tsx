import Link from "next/link";
import { ChevronDown } from "lucide-react";

import { TextoDeRespuesta } from "@/components/ayuda/texto-de-respuesta";
import { StatusBadge } from "@/components/domain/status-badge";
import { Badge } from "@/components/ui/badge";
import type { AyudaConsultaRecibida } from "@/lib/api/types";
import { RESULTADO, pantallaDe, respuestaDe, textoVencido } from "@/lib/ayuda/bandeja";
import { ETIQUETA_DE_MOTIVO, hrefDeFuente } from "@/lib/ayuda/chat";
import { formatDateTime } from "@/lib/format";
import { t } from "@/lib/i18n";

/** Una pregunta del chat de ayuda: cerrada dice quién y desde dónde; abierta, qué se contestó y con qué (HU-AYU-07). */
export function PreguntaRecibida({ consulta: c, zona }: { consulta: AyudaConsultaRecibida; zona: string }) {
  const nivel = c.nivel === "administrador" ? t("Administrator||nivel") : t("User||nivel");
  return (
    <li className="border-b border-border-soft last:border-b-0">
      <details className="group">
        <summary className="flex min-h-16 cursor-pointer list-none items-center gap-3 px-4 py-3 hover:bg-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus [&::-webkit-details-marker]:hidden">
          <span className="flex min-w-0 flex-1 flex-col gap-1">
            <span className={c.pregunta === null ? "text-sm italic text-text-soft" : "line-clamp-2 text-sm font-medium break-words text-headline group-open:line-clamp-none"}>
              {c.pregunta ?? textoVencido()}
            </span>
            <span className="text-xs break-words text-text-soft">
              {[c.tenant_name || t("Unnamed"), nivel, pantallaDe(c), formatDateTime(c.created_at, zona)].join(" · ")}
            </span>
          </span>
          <span className="flex shrink-0 flex-col items-end gap-1">
            <StatusBadge value={c.resultado} map={RESULTADO} />
            {c.util === false && <Badge variant="danger">{t("Didn't help")}</Badge>}
            {c.util === true && <Badge variant="success">{t("It helped")}</Badge>}
          </span>
          <ChevronDown className="h-4 w-4 shrink-0 text-text-soft transition-transform duration-150 group-open:rotate-180 motion-reduce:transition-none" aria-hidden />
        </summary>
        <dl className="flex flex-col gap-4 border-t border-border-soft bg-bg-deep px-4 py-4 text-sm [&_dt]:mb-1 [&_dt]:text-xs [&_dt]:text-text-soft">
          <div>
            <dt>{t("Answer||ayuda")}</dt>
            <dd className="max-w-prose">
              <TextoDeRespuesta texto={respuestaDe(c)} />
            </dd>
          </div>
          {c.motivo_no_util && (
            <div>
              <dt>{t("Why it didn't help")}</dt>
              <dd className="text-body">{ETIQUETA_DE_MOTIVO[c.motivo_no_util]}</dd>
            </div>
          )}
          {c.fuentes.length > 0 && (
            <div>
              <dt>{t("Guide sections used")}</dt>
              <dd>
                <ul className="flex flex-col gap-1">
                  {c.fuentes.map((f) => (
                    <li key={`${f.slug}#${f.ancla}`}>
                      {f.titulo ? (
                        <Link href={hrefDeFuente(f)} className="text-link hover:underline">
                          {f.titulo}
                        </Link>
                      ) : (
                        <span className="break-all text-text-soft">{t("{slug} (no longer in the guide)", { slug: f.slug })}</span>
                      )}
                    </li>
                  ))}
                </ul>
              </dd>
            </div>
          )}
          {c.contenido_version !== null && (
            <div>
              <dt>{t("Guide version")}</dt>
              <dd className="tabular-nums text-body">{c.contenido_version}</dd>
            </div>
          )}
        </dl>
      </details>
    </li>
  );
}
