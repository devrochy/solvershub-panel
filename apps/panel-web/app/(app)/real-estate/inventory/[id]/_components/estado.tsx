"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm";
import { FormFeedback } from "@/components/ui/form-feedback";
import { BFF, ESTADOS, mensajeDeError, type InmuebleDetalle } from "@/lib/inmobiliario";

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
const VERBO: Record<string, string> = {
  publicado: "Publicar",
  reservado: "Marcar reservado",
  arrendado: "Marcar arrendado",
  vendido: "Marcar vendido",
  retirado: "Retirar",
  borrador: "Volver a borrador",
};

export function CambiarEstado({ inmueble }: { inmueble: InmuebleDetalle }) {
  const router = useRouter();
  const confirmar = useConfirm();
  const [estado, setEstado] = useState<{ cargando?: boolean; error?: string }>({});

  async function cambiar(nuevo: string) {
    if (nuevo === "publicado" || nuevo === "retirado") {
      const ok = await confirmar({
        title: nuevo === "publicado" ? "¿Publicar este inmueble?" : "¿Retirar este inmueble?",
        description:
          nuevo === "publicado"
            ? "El asistente podrá buscarlo y mostrarlo a los clientes."
            : "El asistente dejará de mostrarlo. Podrás volver a ponerlo en borrador.",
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
      setEstado({ error: mensajeDeError(await res.json().catch(() => null), "No se pudo cambiar el estado.") });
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
