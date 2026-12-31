"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Sparkles, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useConfirm } from "@/components/ui/confirm";
import type { EstadoDatosDePruebaModulo, LoteGenerado } from "@/lib/api/types";
import {
  conteoLegible,
  IR_A_IDENTIDAD,
  llamarDatosDePruebaDeModulo,
  MODULOS_DE_PRUEBA,
  resumenDelLote,
  type ModuloDatosDePrueba,
} from "@/lib/datos-de-prueba";
import { toast } from "@/lib/toast-store";
import { t } from "@/lib/i18n";

/**
 * Aviso y acciones de datos de prueba dentro de un módulo (HU-QA-10). Solo se renderiza cuando
 * la API de test responde: en producción la función no existe.
 */
export function DatosDePruebaDelModulo({
  modulo,
  estado,
}: {
  modulo: ModuloDatosDePrueba;
  estado: EstadoDatosDePruebaModulo;
}) {
  const router = useRouter();
  const confirmar = useConfirm();
  const [trabajando, setTrabajando] = useState<"generar" | "borrar" | null>(null);
  const copia = MODULOS_DE_PRUEBA[modulo];
  const lote = estado.lote ?? null;

  async function generar() {
    if (estado.falta_descripcion) {
      const ir = await confirmar({
        title: t("Your business description is missing"),
        description:
          t("Test data is generated from what your business does. Write it in Settings › Identity and try again."),
        confirmLabel: t("Go to Identity"),
        destructive: false,
      });
      if (ir) router.push(IR_A_IDENTIDAD);
      return;
    }
    if (lote) {
      const ok = await confirmar({
        title: t("Generate new test data for {titulo}?", { titulo: copia.titulo }),
        description: t("The previous test data ({conteoLegible}) is replaced. What you created manually doesn't change.", { conteoLegible: conteoLegible(lote.conteos) }),
        confirmLabel: t("Generate again"),
        destructive: false,
      });
      if (!ok) return;
    }
    setTrabajando("generar");
    const r = await llamarDatosDePruebaDeModulo<LoteGenerado>(modulo, "POST");
    setTrabajando(null);
    if (!r.ok) {
      if (r.code === "descripcion_requerida") router.push(IR_A_IDENTIDAD);
      toast.error(r.error);
      return;
    }
    toast.success(resumenDelLote(r.data));
    router.refresh();
  }

  async function borrar() {
    if (!lote) return;
    const ok = await confirmar({
      title: t("Delete the {titulo} test data?", { titulo: copia.titulo }),
      description: t("{conteoLegible} created by “Generate test data” will be removed. What you created manually doesn't change.", { conteoLegible: conteoLegible(lote.conteos) }),
      confirmLabel: t("Delete test data"),
    });
    if (!ok) return;
    setTrabajando("borrar");
    const r = await llamarDatosDePruebaDeModulo<{ retirados: number }>(modulo, "DELETE");
    setTrabajando(null);
    if (!r.ok) {
      toast.error(r.error);
      return;
    }
    toast.success(t("Test data deleted."));
    router.refresh();
  }

  if (!estado.disponible) {
    return (
      <Card>
        <CardContent className="flex items-start gap-3 py-4">
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-text-soft" aria-hidden />
          <p className="text-sm text-body">
            {estado.motivo ?? t("This module has no test data to generate.")}
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent className="flex flex-wrap items-start gap-3 py-4">
        <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-link" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="text-headline">{t("{titulo} test data", { titulo: copia.titulo })}</p>
          <p className="text-sm text-body">{copia.descripcion}</p>
          <p className="text-xs text-text-soft">{copia.aviso}</p>
          {lote ? (
            <p className="mt-1 text-xs text-text-soft">
              {t("Last batch: {conteoLegible}.", { conteoLegible: conteoLegible(lote.conteos) })}
            </p>
          ) : null}
        </div>
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          {lote && (
            <Button
              variant="ghost"
              onClick={borrar}
              loading={trabajando === "borrar"}
              disabled={trabajando !== null}
            >
              <Trash2 aria-hidden /> {t("Delete test data")}
            </Button>
          )}
          <Button
            variant="accent"
            onClick={generar}
            loading={trabajando === "generar"}
            disabled={trabajando !== null}
          >
            <Sparkles aria-hidden />
            {trabajando === "generar" ? t("Generating…") : t("Generate test data")}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
