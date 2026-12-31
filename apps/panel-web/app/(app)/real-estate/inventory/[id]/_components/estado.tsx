"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm";
import { FormFeedback } from "@/components/ui/form-feedback";
import { BFF, ESTADOS, mensajeDeError, type InmuebleDetalle } from "@/lib/inmobiliario";
import { localized, t } from "@/lib/i18n";

/** Siguientes pasos de cada estado. Publicar y retirar piden confirmación: lo ve el cliente (design.md). */
const SIGUIENTES: Record<string, string[]> = {
  borrador: ["publicado"],
  en_validacion: ["publicado", "borrador"],
  publicado: ["reservado", "arrendado", "vendido", "retirado"],
  reservado: ["publicado", "arrendado", "vendido"],
  arrendado: ["publicado"],
  vendido: [],
  retirado: ["borrador"],
};
const VERBO: Record<string, string> = localized(() => ({
  publicado: t("Publish"),
  reservado: t("Mark as reserved"),
  arrendado: t("Mark as rented"),
  vendido: t("Mark as sold"),
  retirado: t("Retire"),
  borrador: t("Back to draft"),
}));

export function CambiarEstado({ inmueble }: { inmueble: InmuebleDetalle }) {
  const router = useRouter();
  const confirmar = useConfirm();
  const [estado, setEstado] = useState<{ cargando?: boolean; error?: string }>({});

  async function cambiar(nuevo: string) {
    if (nuevo === "publicado" || nuevo === "retirado") {
      const ok = await confirmar({
        title: nuevo === "publicado" ? t("Publish this property?") : t("Retire this property?"),
        description:
          nuevo === "publicado"
            ? t("The assistant will be able to search for it and show it to customers.")
            : t("The assistant will stop showing it. You can move it back to draft."),
        confirmLabel: VERBO[nuevo],
        destructive: nuevo === "retirado",
      });
      if (!ok) return;
    }
    setEstado({ cargando: true });
    const res = await fetch(`${BFF}/inmuebles/${inmueble.id}/estado`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ estado: nuevo }),
    });
    if (!res.ok) {
      setEstado({ error: mensajeDeError(await res.json().catch(() => null), t("Couldn't change the status.")) });
      return;
    }
    setEstado({});
    router.refresh();
  }

  const siguientes = SIGUIENTES[inmueble.estado_comercial] ?? [];
  if (siguientes.length === 0) return null;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        {siguientes.map((s, i) => (
          <Button key={s} variant={i === 0 ? "default" : "outline"} disabled={estado.cargando} onClick={() => cambiar(s)}>
            {VERBO[s] ?? ESTADOS[s]?.label}
          </Button>
        ))}
      </div>
      <FormFeedback error={estado.error} />
    </div>
  );
}
