"use client";

import { ChevronRight, Timer } from "lucide-react";
import { useEffect, useState } from "react";

import { ListaAutomatizaciones } from "@/app/(app)/settings/automations/_components/lista";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import type { AutomatizacionesResponse } from "@/lib/api/types";
import { t } from "@/lib/i18n";

/**
 * Las automatizaciones de un ajuste (HU-CFG-19): una fila que dice cuántas hay y abre un cajón lateral con sus
 * tarjetas (encender o apagar, hora, ventana, historial). Se usa en los ajustes de cada módulo (`ajuste` = el pack),
 * en Captar leads (`captar_leads`) y en Configuración (`plataforma`, lo general).
 *
 * Pide su lista a `/api/automatizaciones?modulo=`; si el negocio no tiene ninguna de ese ajuste, o no se pudo leer,
 * no pinta nada (no una fila vacía). El backend decide qué ve el negocio (plan y configuración, HU-CFG-17).
 */
export function AutomatizacionesDelAjuste({
  ajuste,
  titulo = t("Automations"),
  puedeEditar,
  abiertaAlInicio = false,
}: {
  ajuste: string;
  titulo?: string;
  puedeEditar: boolean;
  /** Abre el cajón al montar (un enlace antiguo a `/configuracion/automatizaciones`). */
  abiertaAlInicio?: boolean;
}) {
  const [datos, setDatos] = useState<AutomatizacionesResponse | null>(null);
  const [abierta, setAbierta] = useState(abiertaAlInicio);

  // `version` sube al guardar un cambio: vuelve a pedir la lista para que el conteo y las tarjetas sigan al día.
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let vigente = true;
    void (async () => {
      try {
        const res = await fetch(`/api/automations?modulo=${encodeURIComponent(ajuste)}`, { cache: "no-store" });
        if (!res?.ok) return;
        const cuerpo = (await res.json()) as AutomatizacionesResponse;
        if (vigente && Array.isArray(cuerpo?.items) && cuerpo.resumen) setDatos(cuerpo);
      } catch {
        // Sin la lista no hay fila: no se rompe la pantalla de ajustes que la contiene.
      }
    })();
    return () => {
      vigente = false;
    };
  }, [ajuste, version]);

  if (!datos || datos.items.length === 0) return null;
  const { total, habilitadas, con_fallo: conFallo } = datos.resumen;
  const resumen = total === 1 ? habilitadas === 1 ? t("{total} automation · {habilitadas} on", { total, habilitadas }) : t("{total} automation · {habilitadas} on||encendidas", { total, habilitadas }) : habilitadas === 1 ? t("{total} automations · {habilitadas} on||encendida", { total, habilitadas }) : t("{total} automations · {habilitadas} on", { total, habilitadas });

  return (
    <Sheet open={abierta} onOpenChange={setAbierta}>
      <SheetTrigger asChild>
        <button
          type="button"
          aria-haspopup="dialog"
          className="flex w-full items-center gap-3 rounded-lg border border-border-soft bg-surface px-4 py-3 text-left transition-colors hover:bg-bg-deep"
        >
          <Timer aria-hidden className="h-4 w-4 shrink-0 text-text-soft" />
          <span className="flex min-w-0 flex-1 flex-col gap-0.5 sm:flex-row sm:items-center sm:gap-4">
            <span className="shrink-0 text-sm font-medium text-headline sm:w-48">{titulo}</span>
            <span className="min-w-0 text-sm text-body max-sm:text-xs max-sm:text-text-soft">{resumen}</span>
          </span>
          {conFallo > 0 && <Badge variant="warning">{t("{conFallo} failing", { conFallo })}</Badge>}
          <ChevronRight aria-hidden className="h-4 w-4 shrink-0 text-text-soft" />
        </button>
      </SheetTrigger>
      <SheetContent
        title={titulo}
        description={t("What the assistant does on its own, at what time, and within which window.")}
        className="sm:max-w-2xl"
      >
        <ListaAutomatizaciones
          items={datos.items}
          resumen={datos.resumen}
          puedeEditar={puedeEditar}
          ajuste={ajuste}
          onCambio={() => setVersion((v) => v + 1)}
        />
      </SheetContent>
    </Sheet>
  );
}
