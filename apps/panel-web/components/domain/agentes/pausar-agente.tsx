"use client";

import { Pause, Play } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm";
import { useAction } from "@/lib/use-action";
import { localized, t } from "@/lib/i18n";

/** Lo que pide cada 409 de la pausa, en palabras del dueño. */
const ERRORES: Record<string, string> = localized(() => ({
  agent_reserved: t("The Coordinator can't be paused: to stop the assistant, pause the business in Settings."),
  agent_archived: t("An archived agent no longer serves: there's no need to pause it."),
}));

/**
 * Pausar o reanudar un especialista desde su ficha (HU-ARCH-38). Aplica en segundos y sin publicar: mientras está
 * en pausa atiende el agente por defecto y nadie le pasa conversaciones; al reanudar vuelve a atender las suyas.
 * Solo especialistas activos (el Coordinador y los archivados no llegan aquí; la API los rechaza igual).
 */
export function PausarAgente({ agenteId, nombre, pausado }: { agenteId: string; nombre: string; pausado: boolean }) {
  const confirm = useConfirm();
  const { run, pending } = useAction();

  async function cambiar() {
    const ok = await confirm(
      pausado
        ? {
            title: t("Resume {nombre}?", { nombre }),
            description: t("It serves its conversations again from the next message."),
            confirmLabel: t("Resume"),
            destructive: false,
          }
        : {
            title: t("Pause {nombre}?", { nombre }),
            description:
              t("It stops serving from the next message, without publishing anything. The default agent handles its conversations and no other agent passes it customers. If this is the default agent, nobody replies until you resume it."),
            confirmLabel: t("Pause"),
          },
    );
    if (!ok) return;
    await run(async () => {
      const res = await fetch(`/api/agent-editor/${agenteId}/${pausado ? "resume" : "pause"}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      if (res.ok) return { ok: true, success: pausado ? t("Agent resumed.") : t("Agent paused.") };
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
      {pausado ? <Play aria-hidden /> : <Pause aria-hidden />}
      {pausado ? t("Resume") : t("Pause")}
    </Button>
  );
}
