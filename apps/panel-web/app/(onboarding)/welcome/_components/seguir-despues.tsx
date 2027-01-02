"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm";
import { textosDeSeguirDespues } from "@/lib/onboarding";
import { toast } from "@/lib/toast-store";
import { cn } from "@/lib/utils";
import { t } from "@/lib/i18n";

/**
 * «Seguir después» de la bienvenida (HU-UX-25): confirma que el agente no atiende hasta terminar y que lo hecho
 * queda guardado, guarda lo que falte de la estación (`guardar`, si la estación tiene algo propio sin guardar) y
 * deja el recorrido omitido: el aviso persistente lo retoma desde Inicio. Va arriba a la derecha, junto al logo.
 */
export function SeguirDespues({
  nombreDelAgente,
  guardar,
  ocupado = false,
  className,
}: {
  nombreDelAgente: string;
  /** Guarda lo de la estación antes de salir; `false` = no se pudo y no se sale. */
  guardar?: () => Promise<boolean>;
  ocupado?: boolean;
  className?: string;
}) {
  const router = useRouter();
  const confirmar = useConfirm();
  const [saliendo, setSaliendo] = useState(false);

  async function omitir() {
    const textos = textosDeSeguirDespues(nombreDelAgente);
    const seguro = await confirmar({
      title: textos.titulo,
      description: textos.detalle,
      confirmLabel: t("Finish later"),
      cancelLabel: t("Continue now"),
      destructive: false,
    });
    if (!seguro) return;
    setSaliendo(true);
    if (guardar && !(await guardar())) {
      setSaliendo(false);
      return;
    }
    const res = await fetch("/api/onboarding/omitir", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" }).catch(
      () => null,
    );
    if (!res?.ok) {
      setSaliendo(false);
      const json = (await res?.json().catch(() => ({}))) as { error?: string } | undefined;
      toast.error(json?.error ?? t("Couldn't save it for later. Try again."));
      return;
    }
    router.replace("/dashboard");
    router.refresh();
  }

  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={() => void omitir()}
      disabled={ocupado || saliendo}
      className={cn("min-h-11 text-link", className)}
    >
      {t("Continue later")}
    </Button>
  );
}
