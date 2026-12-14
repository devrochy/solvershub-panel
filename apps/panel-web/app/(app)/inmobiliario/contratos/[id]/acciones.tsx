"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm";
import { FormFeedback } from "@/components/ui/form-feedback";
import { BFF, mensajeDeError } from "@/lib/inmobiliario";

/** Marcar vigente (crea el cobro; si quedó sin cobro, reintenta) y terminar un contrato (HU-INMO-23). Son acciones humanas. */
export function Acciones({ id, estado, sinCobro }: { id: string; estado: string; sinCobro: boolean }) {
  const router = useRouter();
  const confirmar = useConfirm();
  const [estadoUi, setEstadoUi] = useState<{ cargando?: boolean; error?: string }>({});

  async function ejecutar(accion: "vigente" | "terminar", porDefecto: string) {
    setEstadoUi({ cargando: true });
    const res = await fetch(`${BFF}/contratos/${id}/${accion}`, { method: "POST" });
    if (!res.ok) {
      setEstadoUi({ error: mensajeDeError(await res.json().catch(() => null), porDefecto) });
      return;
    }
    setEstadoUi({});
    router.refresh();
  }

  async function vigente() {
    const ok = await confirmar({
      title: "¿Marcar el contrato vigente?",
      description: "Se crea el cobro mensual del canon al arrendatario. Solo puede haber un contrato vigente por inmueble.",
      confirmLabel: "Marcar vigente",
    });
    if (ok) await ejecutar("vigente", "No se pudo marcar vigente el contrato.");
  }

  async function terminar() {
    const ok = await confirmar({
      title: "¿Terminar el contrato?",
      description: "Se cancela el cobro del canon. No se puede deshacer.",
      confirmLabel: "Terminar contrato",
    });
    if (ok) await ejecutar("terminar", "No se pudo terminar el contrato.");
  }

  return (
    <section aria-label="Acciones" className="flex max-w-xl flex-col gap-3 rounded-lg border border-border-soft p-4">
      <div className="flex gap-2">
        {estado === "borrador" && (
          <Button onClick={vigente} disabled={estadoUi.cargando}>
            Marcar vigente
          </Button>
        )}
        {estado === "vigente" && sinCobro && (
          <Button onClick={() => ejecutar("vigente", "No se pudo crear el cobro.")} disabled={estadoUi.cargando}>
            Reintentar el cobro
          </Button>
        )}
        {estado === "vigente" && (
          <Button variant="danger" onClick={terminar} disabled={estadoUi.cargando}>
            Terminar contrato
          </Button>
        )}
      </div>
      <FormFeedback error={estadoUi.error} />
    </section>
  );
}
