"use client";

import { useRef } from "react";
import { MessageCircle, RefreshCw } from "lucide-react";

import { BotonCopiar } from "@/components/domain/boton-copiar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useConfirm } from "@/components/ui/confirm";
import { enlaceDeWhatsApp } from "@/lib/referidos";
import { useAction } from "@/lib/use-action";
import { t, tr } from "@/lib/i18n";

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
      title: t("Regenerate your code?"),
      description: t("Your code {codigo} and the link you already shared stop working. Referrals that already came through it aren't lost.", { codigo }),
      confirmLabel: t("Regenerate code"),
      destructive: true,
    });
    if (!ok) return;
    clave.current ??= crypto.randomUUID();
    await run(async () => {
      const res = await fetch("/api/referrals/my-code/regenerate", { method: "POST", headers: { "Idempotency-Key": clave.current as string } }).catch(() => null);
      if (!res) return { ok: false, error: t("Couldn't reach the server.") };
      if (res.ok) {
        clave.current = null;
        return { ok: true, success: t("We generated a new code.") };
      }
      const json = (await res.json().catch(() => ({}))) as { error?: unknown; code?: unknown };
      // Un error definitivo (no de red ni del servidor) cierra el intento: la próxima pulsación usa otra clave.
      if (res.status < 500) clave.current = null;
      return {
        ok: false,
        status: res.status,
        error: typeof json.error === "string" && json.error ? json.error : t("Couldn't regenerate the code."),
      };
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle as="h2">{t("Recommend SolversHub")}</CardTitle>
        <CardDescription>
          {programaActivo
            ? t("When a business joins with your code and pays for its first plan, you both get gift credits.")
            : t("The program is paused for now. Your code is kept and works again when it's turned on.")}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div className="flex flex-col gap-1">
            <span className="text-sh-label text-body">{t("Your code")}</span>
            <span
              data-testid="codigo-de-referido"
              className="w-fit rounded-md border border-border-soft bg-hover px-4 py-2 font-mono text-2xl font-semibold tracking-[0.25em] text-headline"
            >
              {codigo}
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            <BotonCopiar texto={codigo} etiqueta={t("Copy code")} />
            <BotonCopiar texto={enlace} etiqueta={t("Copy link")} />
            <Button asChild>
              <a href={enlaceDeWhatsApp(enlace)} target="_blank" rel="noopener noreferrer">
                <MessageCircle className="h-4 w-4" aria-hidden />
                {tr("Share on WhatsApp<0> (opens in a new tab)</0>", {}, [(dentro) => <span className="sr-only">{dentro}</span>])}
              </a>
            </Button>
          </div>
        </div>
        <p className="break-all text-sm text-text-soft">
          {tr("Your link: <0>{replace}</0>", { replace: enlace.replace(/^https?:\/\//, "") }, [(dentro) => <span className="text-body">{dentro}</span>])}
        </p>
        <div className="border-t border-border-soft pt-3">
          <Button type="button" variant="ghost" size="sm" disabled={pending} onClick={() => void regenerar()}>
            <RefreshCw className="h-4 w-4" aria-hidden />
            {t("Regenerate code")}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
