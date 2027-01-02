"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { CloudUpload, ExternalLink, Info } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { HealthConnectionMeta, OpcionesMetaResultado, OpcionesPlantilla } from "@/lib/api/types";
import {
  FALLO_NO_ROMPE_LA_VERSION,
  avisoDeDegradacion,
  enlacePlantillasMeta,
  estadoDeVersion,
} from "@/lib/plantillas-opciones-meta";

import { ZONA_POR_DEFECTO } from "@/lib/fechas";

import { EstadoDeMeta } from "./estado-de-meta";
import { PublicarEnMeta } from "./publicar-en-meta";
import { localeTag, t, tr } from "@/lib/i18n";

const fecha = (iso: string) =>
  new Intl.DateTimeFormat(localeTag(), {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: ZONA_POR_DEFECTO,
  }).format(new Date(iso));

/**
 * Versiones publicadas y su plantilla de Meta (HU-OPC-04 y HU-OPC-06): para cada versión, si ya está en Meta y
 * en qué estado, y la acción de publicarla o reintentarla. Cada versión es una plantilla de Meta distinta
 * (`<clave>_v<n>`): una aprobada nunca se edita. Solo el propietario (o el master) escribe.
 */
export function VersionesYMeta({
  plantilla,
  conexiones,
  puedeEscribir,
  onActualizar,
  onBanderaApagada,
  etiquetasDeDatos,
}: {
  plantilla: OpcionesPlantilla;
  conexiones: readonly HealthConnectionMeta[];
  puedeEscribir: boolean;
  /** Vuelve a leer la plantilla: el estado de Meta cambia por webhook, no por esta pantalla. */
  onActualizar: () => void | Promise<void>;
  onBanderaApagada?: () => void;
  /** Nombre en palabras de cada dato del mensaje (`cliente.nombre` → «Nombre del cliente»), para los ejemplos. */
  etiquetasDeDatos?: Record<string, string>;
}) {
  // Respuesta del último intento por versión: trae `outcome` y `reintentable`, que la API no guarda.
  const [ultimos, setUltimos] = useState<Record<number, OpcionesMetaResultado>>({});
  // El diálogo vive aquí y no en la fila: al terminar, la plantilla se recarga y la fila deja de ofrecer la acción,
  // pero el resultado tiene que seguir a la vista hasta que el dueño lo cierre.
  const [abierta, setAbierta] = useState<{ version: number; reintento: boolean } | null>(null);
  const cerrar = useCallback(() => setAbierta(null), []);
  const alResultado = useCallback(
    (n: number) => (r: OpcionesMetaResultado) => {
      setUltimos((prev) => ({ ...prev, [n]: r }));
      void onActualizar();
    },
    [onActualizar],
  );

  if (plantilla.versiones.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>{t("Outside the 24 hours")}</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-text-soft">
          {t("Once you publish the template you can send it to Meta, so the message also reaches people who haven't written in the last day.")}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("Outside the 24 hours")}</CardTitle>
        <p className="text-sm text-text-soft">
          {t("To reach people who haven't written in the last day, each published version goes through Meta. An approved one can't be edited: a change is a new version.")}
        </p>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {!puedeEscribir && (
          <p className="text-xs text-text-soft">{t("Only the business owner can publish to Meta. You can view the status.")}</p>
        )}
        <ul className="flex flex-col gap-4">
          {plantilla.versiones.map((v) => {
            const ultimo = ultimos[v.version_n] ?? null;
            const estado = estadoDeVersion(v.meta, ultimo);
            const retirada = v.retirada_en !== null;
            const aviso = v.vigente && !retirada ? avisoDeDegradacion(estado) : null;
            const sePuedePublicar = puedeEscribir && !retirada && !estado.enMeta;
            const sePuedeReintentar = puedeEscribir && !retirada && estado.enMeta && estado.reintentable;
            // Un primer intento que falló sin dejar la plantilla reservada también se reintenta.
            const reintentar = sePuedeReintentar || (sePuedePublicar && !!ultimo && !ultimo.ok && ultimo.reintentable);
            return (
              <li key={v.version_n} className="flex flex-col gap-3 rounded-lg border border-border-soft p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-medium text-headline">{t("Version {version_n}", { version_n: v.version_n })}</h3>
                  <span className="text-xs text-text-soft">{fecha(v.publicada_en)}</span>
                  {v.vigente && !retirada && <Badge variant="success">{t("Current")}</Badge>}
                  {retirada && <Badge variant="neutral">{t("Taken down")}</Badge>}
                </div>

                {retirada && !estado.enMeta ? (
                  <p className="text-sm text-text-soft">{t("This version is retired and can no longer be sent to Meta. Publish a new version.")}</p>
                ) : (
                  <EstadoDeMeta estado={estado} categoria={v.meta?.categoria} />
                )}

                {ultimo && !ultimo.ok && <p className="text-xs text-text-soft">{FALLO_NO_ROMPE_LA_VERSION()}</p>}

                {aviso && (
                  <div role="note" className="flex items-start gap-2 rounded-md bg-status-info-bg p-3 text-xs text-status-info-fg">
                    <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                    <div>
                      <p className="font-medium">{aviso.titulo}</p>
                      <p className="mt-0.5">{aviso.texto}</p>
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  {(sePuedePublicar || sePuedeReintentar) && (
                    <Button
                      type="button"
                      variant={reintentar ? "outline" : "accent"}
                      size="sm"
                      onClick={() => setAbierta({ version: v.version_n, reintento: reintentar })}
                    >
                      <CloudUpload className="h-4 w-4" aria-hidden />
                      {reintentar ? tr("Retry<0> version {version_n}</0>", { version_n: v.version_n }, [(dentro) => <span className="sr-only">{dentro}</span>]) : tr("Publish to Meta<0> version {version_n}</0>", { version_n: v.version_n }, [(dentro) => <span className="sr-only">{dentro}</span>])}
                    </Button>
                  )}
                  {estado.enMeta && (
                    <Link
                      href={enlacePlantillasMeta(conexiones)}
                      className="inline-flex items-center gap-1 text-xs text-link underline-offset-2 hover:underline"
                    >
                      {t("View in Meta templates")}
                      <ExternalLink className="h-3 w-3" aria-hidden />
                    </Link>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </CardContent>
      {abierta && (
        <PublicarEnMeta
          key={abierta.version}
          clave={plantilla.clave}
          version={abierta.version}
          definicion={plantilla.versiones.find((v) => v.version_n === abierta.version)?.vigente ? plantilla.definicion_vigente : null}
          conexiones={conexiones}
          reintento={abierta.reintento}
          onResultado={alResultado(abierta.version)}
          onCerrar={cerrar}
          onBanderaApagada={onBanderaApagada}
          etiquetasDeDatos={etiquetasDeDatos}
        />
      )}
    </Card>
  );
}
