"use client";

import { useEffect, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { FormFeedback } from "@/components/ui/form-feedback";
import type { RetiredAsideConnection, RetiredReferenceRow, RetiredReferencesReport } from "@/lib/api/types";
import {
  AYUDA_APARTE,
  ETIQUETA_APARTE,
  agruparPorAgente,
  etiquetaDeAlcance,
  resumenDelReporte,
} from "@/lib/referencias-retiradas";
import { t, tr } from "@/lib/i18n";

type Lectura = { reporte: RetiredReferencesReport } | { error: string } | { sinPermiso: true };

async function leer(url: string): Promise<Lectura> {
  const res = await fetch(url, { cache: "no-store" });
  // Solo master: para quien no lo es, el bloque no existe (nunca un 403 por diseño).
  if (res.status === 403) return { sinPermiso: true };
  const json = (await res.json().catch(() => ({}))) as RetiredReferencesReport & { error?: string };
  // PLT-04: una lectura que falla se dice con nuestras palabras, no con el texto crudo de la API.
  return res.ok ? { reporte: json } : { error: t("We couldn't check whether this business mentions something retired. Reopen it in a moment.") };
}

function Fila({ fila }: { fila: RetiredReferenceRow }) {
  return (
    <li className="flex flex-col gap-1 rounded-md border border-border-soft p-3">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant={fila.scope === "draft" ? "neutral" : "warning"}>{etiquetaDeAlcance(fila)}</Badge>
        <code className="break-all text-xs text-text-soft">{fila.path}</code>
      </div>
      <p className="text-sm text-body">{fila.message}</p>
      {fila.where.length > 0 && (
        <p className="break-words text-xs text-text-soft">{t("In use in: {where}", { where: fila.where.join(" · ") })}</p>
      )}
    </li>
  );
}

function ListaPorAgente({ filas, titulo }: { filas: RetiredReferenceRow[]; titulo: string }) {
  return (
    <ul className="flex flex-col gap-3" aria-label={titulo}>
      {agruparPorAgente(filas).map((g) => (
        <li key={g.agente} className="flex flex-col gap-2">
          <p className="text-sm font-medium text-headline">{t("Agent {agente}", { agente: g.agente })}</p>
          <ul className="flex flex-col gap-2">
            {g.filas.map((f, i) => (
              <Fila key={`${f.scope}-${f.version}-${f.path}-${i}`} fila={f} />
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}

function Apartado({ aside }: { aside: RetiredAsideConnection[] }) {
  return (
    <details className="rounded-md border border-border-soft px-3 py-2">
      <summary className="cursor-pointer text-sm font-medium text-headline">
        {t("Set aside, not counted as a failure ({length})", { length: aside.length })}
      </summary>
      <ul className="mt-3 flex flex-col gap-4">
        {aside.map((c) => (
          <li key={c.connection_id} className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="neutral">{ETIQUETA_APARTE[c.reason]}</Badge>
              <span className="break-all text-xs text-text-soft">
                {c.connection_id}
                {c.release !== null && ` · release #${c.release}`}
              </span>
            </div>
            <p className="text-xs text-text-soft">{AYUDA_APARTE[c.reason]}</p>
            {c.rows.length > 0 && (
              <ul className="flex flex-col gap-1 pl-4 text-sm text-body">
                {c.rows.map((f, i) => (
                  <li key={`${f.agent}-${f.path}-${i}`} className="list-disc">
                    <span className="font-medium text-headline">{f.agent}:</span> {f.message}
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </details>
  );
}

/**
 * Referencias retiradas del negocio (HU-AOS-59, solo lectura, master): qué agentes y releases nombran una
 * acción o un procedimiento que el código ya retiró. Solo avisa: corregirlo lo decide una persona del equipo
 * con `agent-core db migrar-referencias`, no hay botón aquí (decisión del dueño, 2026-11-03).
 */
export function ReferenciasRetiradas({ tenantId }: { tenantId: string }) {
  const url = `/api/platform/tenants/${tenantId}/retired-references`;
  const [lectura, setLectura] = useState<Lectura | null>(null);

  useEffect(() => {
    let vigente = true;
    void leer(url).then((l) => {
      if (vigente) setLectura(l);
    });
    return () => {
      vigente = false;
    };
  }, [url]);

  if (lectura && "sinPermiso" in lectura) return null;
  const titulo = `retiradas-${tenantId}`;
  return (
    <section className="flex flex-col gap-3 border-t border-border-soft pt-4" aria-labelledby={titulo}>
      <p id={titulo} className="text-sm font-medium text-headline">
        {t("Retired references")}
      </p>
      {!lectura ? (
        <p className="text-sm text-body">{t("Checking agents and releases…")}</p>
      ) : "error" in lectura ? (
        <p role="status" className="text-sm text-body">
          {lectura.error}
        </p>
      ) : (
        <Contenido r={lectura.reporte} />
      )}
    </section>
  );
}

function Contenido({ r }: { r: RetiredReferencesReport }) {
  const hayAparte = r.aside.length > 0;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant={r.affected ? "warning" : "success"}>{r.affected ? t("Some are affected") : t("None affected")}</Badge>
        <p className="text-sm text-body">{resumenDelReporte(r)}</p>
      </div>
      {r.error && (
        <FormFeedback error={<>{t("Couldn't check the whole business: {error}", { error: r.error })}</>} />
      )}

      {r.rows.length > 0 && <ListaPorAgente filas={r.rows} titulo={t("Affected agents and versions")} />}

      {r.affected_connections.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <p className="text-sm font-medium text-headline">{t("Affected active releases")}</p>
          <ul className="flex flex-col gap-1 text-sm text-body">
            {r.affected_connections.map((c) => (
              <li key={`${c.connection_id}-${c.release}`} className="break-all">
                {tr("Connection <0>{connection_id}</0> · release #{release}", { connection_id: c.connection_id, release: c.release }, [(dentro) => <span className="text-text-soft">{dentro}</span>])}
              </li>
            ))}
          </ul>
        </div>
      )}

      {r.drafts.length > 0 && (
        <div className="flex flex-col gap-2">
          <p className="text-sm font-medium text-headline">{t("Drafts with retired references")}</p>
          <p className="text-xs text-text-soft">
            {t("The owner sees them flagged in their editor. They don't count as failures and aren't migrated automatically.")}
          </p>
          <ListaPorAgente filas={r.drafts} titulo={t("Drafts with retired references")} />
        </div>
      )}

      {hayAparte && <Apartado aside={r.aside} />}

      {r.affected && (
        <p className="text-xs text-text-soft">
          {tr("This only warns. Someone on the team decides whether to fix it: <0>agent-core db migrar-referencias</0> shows the change before applying it.", {}, [(dentro) => <code>{dentro}</code>])}
        </p>
      )}
    </div>
  );
}
