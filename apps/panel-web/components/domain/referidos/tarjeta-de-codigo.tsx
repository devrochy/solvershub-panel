"use client";

import { useRef } from "react";
import { MessageCircle, RefreshCw } from "lucide-react";

import { BotonCopiar } from "@/components/domain/boton-copiar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useConfirm } from "@/components/ui/confirm";
import { enlaceDeWhatsApp } from "@/lib/referidos";
import { useAction } from "@/lib/use-action";

/**
 * Código y enlace para recomendar SolversHub (HU-REF-11). Copiar y compartir por WhatsApp son un toque;
 * regenerar retira el código anterior, así que pide confirmación y manda una `Idempotency-Key` que se
 * conserva hasta que sale bien (un reintento por red no regenera dos veces).
 */
export function TarjetaDeCodigo({ codigo, enlace, programaActivo }: { codigo: string; enlace: string; programaActivo: boolean }) {
  const confirm = useConfirm();
  const { run, pending } = useAction();
  const clave = useRef<string | null>(null);

  async function regenerar() {
    const ok = await confirm({
      title: "¿Regenerar tu código?",
      description: `Tu código ${codigo} y el enlace que ya compartiste dejan de funcionar. Los referidos que ya llegaron con él no se pierden.`,
      confirmLabel: "Regenerar código",
      destructive: true,
    });
    if (!ok) return;
    clave.current ??= crypto.randomUUID();
    await run(async () => {
      const res = await fetch("/api/referidos/mi-codigo/regenerar", { method: "POST", headers: { "Idempotency-Key": clave.current as string } }).catch(() => null);
      if (!res) return { ok: false, error: "No se pudo contactar el servidor." };
      if (res.ok) {
        clave.current = null;
        return { ok: true, success: "Generamos un código nuevo." };
      }
      const json = (await res.json().catch(() => ({}))) as { error?: unknown; code?: unknown };
      // Un error definitivo (no de red ni del servidor) cierra el intento: la próxima pulsación usa otra clave.
      if (res.status < 500) clave.current = null;
      return {
        ok: false,
        status: res.status,
        error: typeof json.error === "string" && json.error ? json.error : "No se pudo regenerar el código.",
      };
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle as="h2">Recomienda SolversHub</CardTitle>
        <CardDescription>
          {programaActivo
            ? "Cuando un negocio entra con tu código y paga su primer plan, los dos reciben créditos de regalo."
            : "El programa está en pausa por ahora. Tu código se conserva y vuelve a funcionar cuando se encienda."}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div className="flex flex-col gap-1">
            <span className="text-sh-label text-body">Tu código</span>
            <span
              data-testid="codigo-de-referido"
              className="w-fit rounded-md border border-border-soft bg-hover px-4 py-2 font-mono text-2xl font-semibold tracking-[0.25em] text-headline"
            >
              {codigo}
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            <BotonCopiar texto={codigo} etiqueta="Copiar código" />
            <BotonCopiar texto={enlace} etiqueta="Copiar enlace" />
            <Button asChild>
              <a href={enlaceDeWhatsApp(enlace)} target="_blank" rel="noopener noreferrer">
                <MessageCircle className="h-4 w-4" aria-hidden />
                Compartir por WhatsApp
                <span className="sr-only"> (se abre en una pestaña nueva)</span>
              </a>
            </Button>
          </div>
        </div>
        <p className="break-all text-sm text-text-soft">
          Tu enlace: <span className="text-body">{enlace.replace(/^https?:\/\//, "")}</span>
        </p>
        <div className="border-t border-border-soft pt-3">
          <Button type="button" variant="ghost" size="sm" disabled={pending} onClick={() => void regenerar()}>
            <RefreshCw className="h-4 w-4" aria-hidden />
            Regenerar código
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
