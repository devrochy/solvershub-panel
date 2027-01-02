"use client";

import { Archive, ArchiveRestore } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm";
import { useAction } from "@/lib/use-action";
import { localized, t } from "@/lib/i18n";

/** Lo que pide cada 409 del PATCH del agente, en palabras del dueño. */
const ERRORES: Record<string, string> = localized(() => ({
  agent_in_use: t("This agent is still serving on a connection. Remove it in the Connections tab and archive it again."),
}));

/**
 * Archivar o reactivar un agente desde su ficha. Archivado no atiende, no se edita, no se publica y
 * no cuenta en el plan; sus conversaciones y registros se quedan. El General y el Coordinador no
 * llegan aquí (`puedeArchivar`), y la API los rechaza igual (409 `agent_reserved`).
 */
export function ArchivarAgente({ agenteId, nombre, archivado }: { agenteId: string; nombre: string; archivado: boolean }) {
  const confirm = useConfirm();
  const { run, pending } = useAction();

  async function cambiar() {
    const ok = await confirm(
      archivado
        ? {
            title: t("Reactivate {nombre}?", { nombre }),
            description: t("It can be edited and published again. To have it serve customers, add it to a connection."),
            confirmLabel: t("Resume||reactivar"),
            destructive: false,
          }
        : {
            title: t("Archive {nombre}?", { nombre }),
            description:
              t("It can no longer be edited or published, and doesn't count toward your plan. Its conversations and records are kept, and you can reactivate it whenever you want."),
            confirmLabel: t("Archive"),
          },
    );
    if (!ok) return;
    await run(async () => {
      const res = await fetch(`/api/agent-editor/${agenteId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: archivado ? "active" : "archived" }),
      });
      if (res.ok) return { ok: true, success: archivado ? t("Agent reactivated.") : t("Agent archived.") };
      const json = (await res.json().catch(() => ({}))) as { error?: string; code?: string };
      return {
        ok: false,
        status: res.status,
        error: (json.code && ERRORES[json.code]) || json.error || t("Couldn't save."),
      };
    });
  }

  return (
    <Button variant="outline" onClick={cambiar} disabled={pending}>
      {archivado ? <ArchiveRestore aria-hidden /> : <Archive aria-hidden />}
      {archivado ? t("Resume||reactivar") : t("Archive")}
    </Button>
  );
}
