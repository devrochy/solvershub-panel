"use client";

import { useId, useState } from "react";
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
 * El que atiende por defecto en una versión publicada no se pausa (409 `agent_is_default`): si se sabe de antes
 * (`unicoEn`) o lo dice la API, el botón queda desactivado con el motivo a la vista. Reanudar nunca se bloquea.
 * Solo especialistas activos (el Coordinador y los archivados no llegan aquí; la API los rechaza igual).
 */
export function PausarAgente({
  agenteId,
  nombre,
  pausado,
  unicoEn = null,
}: {
  agenteId: string;
  nombre: string;
  pausado: boolean;
  /** Conexión en la que es el único especialista publicado: ahí atiende por defecto seguro. */
  unicoEn?: string | null;
}) {
  const confirm = useConfirm();
  const { run, pending } = useAction();
  const idMotivo = useId();
  const [rechazo, setRechazo] = useState<string | null>(null);
  const motivo = pausado
    ? null
    : (rechazo ??
      (unicoEn
        ? t("It can't be paused: it's the only agent serving on “{conexion}” and nobody would reply. Publish a version with another default agent first, or pause the business or the connection.", { conexion: unicoEn })
        : null));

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
              t("It stops serving from the next message, without publishing anything. The default agent handles its conversations and no other agent passes it customers. The agent that serves by default can't be paused."),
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
      if (json.code === "agent_is_default") {
        const porque = json.error || t("It serves by default on a published connection: publish a version with another default agent first.");
        setRechazo(porque);
        return { ok: false, status: res.status, error: porque };
      }
      return {
        ok: false,
        status: res.status,
        error: (json.code && ERRORES[json.code]) || json.error || t("Couldn't save."),
      };
    });
  }

  return (
    <div className="flex max-w-xs flex-col gap-1">
      <Button variant="outline" className="self-start" onClick={cambiar} disabled={pending || motivo !== null} aria-describedby={motivo ? idMotivo : undefined}>
        {pausado ? <Play aria-hidden /> : <Pause aria-hidden />}
        {pausado ? t("Resume") : t("Pause")}
      </Button>
      {motivo && (
        <p id={idMotivo} className="text-xs text-text-soft">
          {motivo}
        </p>
      )}
    </div>
  );
}
