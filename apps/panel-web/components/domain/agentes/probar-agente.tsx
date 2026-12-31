"use client";

import { useState } from "react";
import Link from "next/link";

import { ChatPrueba } from "@/app/(app)/assistant/_components/chat-prueba";
import { Button } from "@/components/ui/button";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Select } from "@/components/ui/select";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import type { ConexionDelAgente } from "@/lib/agentes-ficha";
import { t } from "@/lib/i18n";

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
    ...(agenteId ? [{ value: SOLO_EL_AGENTE, label: t("Only {nombre}", { nombre }) }] : []),
    ...conexiones.map((c) => ({ value: c.id, label: agenteId ? t("As on {label}", { label: c.label }) : c.label })),
  ];
  return (
    <Sheet defaultOpen={abierto}>
      <SheetTrigger asChild>
        <Button type="button" variant="outline">
          {t("Test||probar")}
        </Button>
      </SheetTrigger>
      <SheetContent
        title={t("Test {nombre}", { nombre })}
        description={
          solo
            ? t("{nombre} replies with your latest save. Nothing is sent and no real data is created.", { nombre })
            : conexion
            ? t("Type as a customer would. What's published on the connection replies; nothing is sent over the channel and no real data is created (actions are simulated).")
            : undefined
        }
        className="sm:max-w-xl"
      >
        {!conexion && !solo ? (
          <div role="status" className="flex flex-col gap-3 rounded-md border border-status-warning-border bg-status-warning-bg p-4 text-sm text-status-warning-fg">
            <p>
              {t("To test {nombre}, it has to be on a connection: the test runs through the connection, like with a real customer.", { nombre })}
            </p>
            {asignarHref && (
              <div>
                <Button asChild variant="accent">
                  <Link href={asignarHref}>{t("Assign to a connection")}</Link>
                </Button>
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {opciones.length > 1 &&
              (opciones.length <= 3 ? (
                <SegmentedControl
                  label={t("Who answers the test")}
                  value={conexion?.id ?? SOLO_EL_AGENTE}
                  onChange={setElegida}
                  options={opciones}
                />
              ) : (
                <Select aria-label={t("Who answers the test")} value={conexion?.id ?? SOLO_EL_AGENTE} onChange={(e) => setElegida(e.target.value)}>
                  {opciones.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </Select>
              ))}
            {conexion && !conexion.atiende && (
              <p role="status" className="rounded-md bg-status-warning-bg px-3 py-2 text-sm text-status-warning-fg">
                {t("{nombre} isn't serving on {label} ({label2}): another agent answers the test.", { nombre, label: conexion.label, label2: conexion.estado.label.toLowerCase() })}
              </p>
            )}
            {conexion?.atiende && conexion.version === null && (
              <p role="status" className="rounded-md bg-status-info-bg px-3 py-2 text-sm text-status-info-fg">
                {t("{nombre} isn't published on {label} yet: publish it so it's part of the test.", { nombre, label: conexion.label })}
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
