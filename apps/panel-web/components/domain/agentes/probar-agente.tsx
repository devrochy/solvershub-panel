"use client";

import { useState } from "react";
import Link from "next/link";

import { ChatPrueba } from "@/app/(app)/asistente/_components/chat-prueba";
import { Button } from "@/components/ui/button";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Select } from "@/components/ui/select";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import type { ConexionDelAgente } from "@/lib/agentes-ficha";

/** La opción que le habla directo al agente, sin pasar por la recepción de una conexión. */
const SOLO_EL_AGENTE = "agente";

/**
 * «Probar» de la ficha del agente (HU-UX-09, AGT-10): un botón que abre el chat de prueba en un cajón. «Probar a
 * Clara» le habla a Clara: con `agenteId` abre con ella y lo último que se le guardó (HU-AOS-72). La prueba por una
 * conexión queda como segunda opción: responde la versión ACTIVA y la recepción elige qué agente contesta, igual que
 * con un cliente. Sin `agenteId` (quien solo puede ver, el Coordinador) la prueba va por la conexión, como antes.
 */
export function ProbarAgente({
  nombre,
  agenteId,
  conexiones,
  inicial,
  asignarHref,
  abierto = false,
}: {
  nombre: string;
  /** El agente especialista que se prueba solo, si el usuario puede editarlo. */
  agenteId?: string;
  conexiones: ConexionDelAgente[];
  /** La conexión con la que abre: la principal donde atiende, si no la primera. */
  inicial: ConexionDelAgente | null;
  asignarHref: string | null;
  /** `?tab=probar` (enlaces de antes): abre con el cajón abierto. */
  abierto?: boolean;
}) {
  const [elegida, setElegida] = useState(agenteId ? SOLO_EL_AGENTE : (inicial?.id ?? ""));
  const solo = Boolean(agenteId) && elegida === SOLO_EL_AGENTE;
  const conexion = solo ? null : (conexiones.find((c) => c.id === elegida) ?? inicial);
  const opciones = [
    ...(agenteId ? [{ value: SOLO_EL_AGENTE, label: `Solo ${nombre}` }] : []),
    ...conexiones.map((c) => ({ value: c.id, label: agenteId ? `Como en ${c.label}` : c.label })),
  ];
  return (
    <Sheet defaultOpen={abierto}>
      <SheetTrigger asChild>
        <Button type="button" variant="outline">
          Probar
        </Button>
      </SheetTrigger>
      <SheetContent
        title={`Probar a ${nombre}`}
        description={
          solo
            ? `Responde ${nombre} con lo último que guardaste. No se envía nada ni se crean datos reales.`
            : conexion
            ? "Escribe como lo haría un cliente. Responde lo que está publicado en la conexión; no se envía nada por el canal ni se crea data real (las acciones se simulan)."
            : undefined
        }
        className="sm:max-w-xl"
      >
        {!conexion && !solo ? (
          <div role="status" className="flex flex-col gap-3 rounded-md border border-status-warning-border bg-status-warning-bg p-4 text-sm text-status-warning-fg">
            <p>
              Para probar a {nombre} tiene que estar en una conexión: la prueba corre por la conexión, como con un cliente real.
            </p>
            {asignarHref && (
              <div>
                <Button asChild variant="accent">
                  <Link href={asignarHref}>Asignar a una conexión</Link>
                </Button>
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {opciones.length > 1 &&
              (opciones.length <= 3 ? (
                <SegmentedControl
                  label="Quién responde la prueba"
                  value={conexion?.id ?? SOLO_EL_AGENTE}
                  onChange={setElegida}
                  options={opciones}
                />
              ) : (
                <Select aria-label="Quién responde la prueba" value={conexion?.id ?? SOLO_EL_AGENTE} onChange={(e) => setElegida(e.target.value)}>
                  {opciones.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </Select>
              ))}
            {conexion && !conexion.atiende && (
              <p role="status" className="rounded-md bg-status-warning-bg px-3 py-2 text-sm text-status-warning-fg">
                {nombre} no está atendiendo en {conexion.label} ({conexion.estado.label.toLowerCase()}): la prueba la responde otro agente.
              </p>
            )}
            {conexion?.atiende && conexion.version === null && (
              <p role="status" className="rounded-md bg-status-info-bg px-3 py-2 text-sm text-status-info-fg">
                {nombre} todavía no está publicado en {conexion.label}: publícalo para que entre en la prueba.
              </p>
            )}
            {conexion ? (
              <ChatPrueba key={conexion.id} conexionId={conexion.id} />
            ) : (
              <ChatPrueba key={SOLO_EL_AGENTE} agenteId={agenteId} />
            )}
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
