"use client";

import { RotateCcw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { textoDeCambios } from "@/lib/ruta-de-lanzamiento";
import { cn } from "@/lib/utils";
import { t } from "@/lib/i18n";

/**
 * Línea de lo recomendado de una estación (HU-UX-24, D-SPEC-49-5). Todo llega preelegido y eso no se avisa: solo
 * aparece si el dueño cambió algo, con cuántos cambios lleva y «Usar lo recomendado». Los cambios los cuenta
 * `cambiosFrenteARecomendado`; volver a lo recomendado lo hace quien la usa con `onUsar`.
 */
export function BarraRecomendado({
  cambios,
  onUsar,
  className,
}: {
  cambios: number;
  onUsar: () => void;
  className?: string;
}) {
  if (cambios <= 0) return null;
  return (
    <div className={cn("flex min-h-11 flex-wrap items-center justify-between gap-x-4 gap-y-1", className)}>
      <p className="text-sm text-body" aria-live="polite">
        {textoDeCambios(cambios)}
      </p>
      <Button variant="outline" size="sm" onClick={onUsar}>
        <RotateCcw className="h-4 w-4" aria-hidden />
        {t("Use the recommended")}
      </Button>
    </div>
  );
}
