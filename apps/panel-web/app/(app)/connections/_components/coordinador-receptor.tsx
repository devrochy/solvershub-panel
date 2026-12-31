import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { components } from "@/lib/api/schema";
import { TEXTO_ATIENDE_COORDINADOR } from "@/lib/conexiones";
import { t as texto } from "@/lib/i18n";

type Posibles = components["schemas"]["AgentPosibles"];

/**
 * Conexión sin especialistas (HU-AOS-95, D-78): la atiende el Coordinador, que recibe y capta leads.
 * Muestra sus habilidades fijas en solo lectura (`/posibles` del Coordinador) y el camino a «Crear agente
 * especialista». Si `/posibles` falla no rompe la ficha: queda el estado y la acción.
 */
export function CoordinadorReceptor({ posibles, puedeCrear }: { posibles: Posibles | null; puedeCrear: boolean }) {
  const habilidad = posibles?.specialty ?? null;
  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <CardTitle as="h3">{TEXTO_ATIENDE_COORDINADOR()}</CardTitle>
          {puedeCrear && (
            <Button asChild variant="accent">
              <Link href="/agents/new">{texto("Create specialist agent")}</Link>
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <p className="text-sm text-body">
          {texto("While there's no specialist, the Coordinator replies, asks for the customer's details and saves them as a lead. When you assign one, it serves and the Coordinator stays on reception.")}
        </p>
        {habilidad && (
          <section aria-label={texto("Coordinator skills")} className="flex flex-col gap-2">
            <h4 className="text-sm font-medium text-headline">{texto("Fixed skills")}</h4>
            <div className="flex flex-col gap-1 rounded-md border border-border-soft p-3">
              <div className="flex items-center gap-2">
                <span className="text-sm text-headline">{habilidad.name}</span>
                <Badge variant="neutral">{texto("Fixed")}</Badge>
              </div>
              {habilidad.description && <p className="text-xs text-text-soft">{habilidad.description}</p>}
              {habilidad.tools.length > 0 && (
                <ul className="mt-1 flex flex-wrap gap-1.5">
                  {habilidad.tools.map((t) => (
                    <li key={t.name} title={t.description} className="rounded-md bg-surface px-2 py-0.5 text-xs text-body">
                      {t.name}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        )}
      </CardContent>
    </Card>
  );
}
