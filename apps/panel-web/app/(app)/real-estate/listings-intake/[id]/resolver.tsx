"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm";
import { Field } from "@/components/ui/field";
import { FormFeedback } from "@/components/ui/form-feedback";
import { Textarea } from "@/components/ui/textarea";
import { BFF, mensajeDeError } from "@/lib/inmobiliario";

/** Aprobar o rechazar una captación (HU-INMO-11). Son acciones humanas: el asistente no las ve. */
export function Resolver({ captacionId, duplicados }: { captacionId: string; duplicados: number }) {
  const router = useRouter();
  const confirmar = useConfirm();
  const [rechazando, setRechazando] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [estado, setEstado] = useState<{ cargando?: boolean; error?: string }>({});

  async function aprobar() {
    const ok = await confirmar({
      title: "¿Aprobar esta captación?",
      description:
        (duplicados ? `Hay ${duplicados} inmueble(s) a menos de 30 m: revisa que no sea un duplicado. ` : "") +
        "Se crea el inmueble en borrador con sus fotos; lo publicas cuando esté listo.",
      confirmLabel: "Aprobar",
    });
    if (!ok) return;
    setEstado({ cargando: true });
    const res = await fetch(`${BFF}/captaciones/${captacionId}/aprobar`, { method: "POST" });
    const json = (await res.json().catch(() => null)) as { inmueble_id?: string } | null;
    if (!res.ok || !json?.inmueble_id) {
      setEstado({ error: mensajeDeError(json, "No se pudo aprobar la captación.") });
      return;
    }
    router.push(`/real-estate/inventory/${json.inmueble_id}`);
  }

  async function rechazar() {
    if (!motivo.trim()) {
      setEstado({ error: "Escribe el motivo del rechazo." });
      return;
    }
    setEstado({ cargando: true });
    const res = await fetch(`${BFF}/captaciones/${captacionId}/rechazar`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ motivo: motivo.trim() }),
    });
    if (!res.ok) {
      setEstado({ error: mensajeDeError(await res.json().catch(() => null), "No se pudo rechazar la captación.") });
      return;
    }
    router.push("/real-estate/listings-intake");
    router.refresh();
  }

  return (
    <section aria-label="Resolver" className="flex max-w-xl flex-col gap-3 rounded-lg border border-border-soft p-4">
      {rechazando ? (
        <>
          <Field label="Motivo del rechazo" htmlFor="motivo" required>
            <Textarea id="motivo" value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={500} />
          </Field>
          <div className="flex gap-2">
            <Button variant="danger" onClick={rechazar} disabled={estado.cargando}>
              Rechazar captación
            </Button>
            <Button variant="outline" onClick={() => setRechazando(false)} disabled={estado.cargando}>
              Cancelar
            </Button>
          </div>
        </>
      ) : (
        <div className="flex gap-2">
          <Button onClick={aprobar} disabled={estado.cargando}>
            Aprobar
          </Button>
          <Button variant="outline" onClick={() => setRechazando(true)} disabled={estado.cargando}>
            Rechazar
          </Button>
        </div>
      )}
      <FormFeedback error={estado.error} />
    </section>
  );
}
