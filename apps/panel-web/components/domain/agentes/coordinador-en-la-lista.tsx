import Link from "next/link";

import { AgentIcon } from "@/components/domain/agent-icon";
import { Button } from "@/components/ui/button";
import { rutaDePersonalizar } from "@/lib/rutas-de-agente";
import { t } from "@/lib/i18n";

/**
 * El Coordinador no sale en el resumen de agentes (es el que recibe y reparte, no un especialista), pero tiene sus
 * opciones propias (ADR-0211, HU-AOS-98). Esta fila es la puerta: las abre (sin permiso de editar, solo para verlas).
 */
export function CoordinadorEnLaLista({ id, nombre, puedeEditar }: { id: string; nombre: string; puedeEditar: boolean }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface p-4">
      <Link href={rutaDePersonalizar(id)} className="flex min-w-0 items-center gap-3">
        <AgentIcon agentKey="coordinador" name={nombre} />
        <span className="flex min-w-0 flex-col">
          <span className="font-medium text-headline">{nombre}</span>
          <span className="text-xs text-text-soft">{t("Receives every conversation and passes it to the agent that knows")}</span>
        </span>
      </Link>
      {puedeEditar && (
        <Button asChild variant="accent">
          <Link href={rutaDePersonalizar(id)}>{t("Customize")}</Link>
        </Button>
      )}
    </div>
  );
}
