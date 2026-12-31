"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { Tabs } from "@/components/ui/tabs";
import type { ListaDeAgendas } from "@/lib/api/types";
import { etiquetaDeDuracion } from "@/lib/calendario/formulario";

import { BusinessHoursForm } from "./business-hours-form";
import { SeccionAgendas } from "./seccion-agendas";
import { MenuTipo, quienAtiende, TipoDialog, type Responsable, type TipoCita } from "./type-actions";
import { t as texto } from "@/lib/i18n";

export type SeccionAjustes = "tipos" | "horario" | "agendas";

export const SECCIONES_AJUSTES: SeccionAjustes[] = ["tipos", "horario", "agendas"];

export function esSeccionAjustes(valor: string | null | undefined): valor is SeccionAjustes {
  return SECCIONES_AJUSTES.includes(valor as SeccionAjustes);
}

/** Lo que cada sección necesita; `null` = la persona no tiene permiso (la sección no se muestra). */
export type DatosAjustes = {
  tipos: (TipoCita & { active?: boolean })[] | null;
  responsables: Responsable[];
  horario: string | null;
  agendas: ListaDeAgendas | null;
  /** Puede crear, editar y eliminar agendas (`pack_calendar:configuracion`). */
  puedeEditarAgendas: boolean;
  /** `?tenant=` pidió otro negocio: conectar guardaría la cuenta en el activo. */
  otroNegocio: boolean;
};

const PLUGIN_ID = "pack_calendar";

/**
 * Cajón de ajustes de Agenda (HU-CAL-08, rediseñado en AGE-08): una sola navegación, pestañas
 * Tipos de cita, Horario y Agendas; se abre sin salir del calendario y en la pestaña que pide
 * `?ajustes=`. Solo aparecen las pestañas que la persona puede ver.
 */
export function AjustesSheet({
  abierto,
  seccion,
  onSeccion,
  onCerrar,
  datos,
}: {
  abierto: boolean;
  seccion: SeccionAjustes | null;
  onSeccion: (s: SeccionAjustes | null) => void;
  onCerrar: () => void;
  datos: DatosAjustes;
}) {
  const pestanas = [
    datos.tipos ? { id: "tipos", label: texto("Appointment types") } : null,
    datos.horario !== null ? { id: "horario", label: texto("Business hours") } : null,
    datos.agendas ? { id: "agendas", label: texto("Calendars") } : null,
  ].filter((p): p is { id: SeccionAjustes; label: string } => p !== null);
  const actual = pestanas.find((p) => p.id === seccion)?.id ?? pestanas[0]?.id ?? null;

  return (
    <Sheet open={abierto} onOpenChange={(o) => !o && onCerrar()}>
      <SheetContent title={texto("Schedule settings")} className="sm:max-w-xl">
        {pestanas.length === 0 || !actual ? (
          <EmptyState
            title={texto("You don't have permission to change the Schedule")}
            description={texto("Ask a business owner for access to Appointment types, Business hours, or Calendars.")}
          />
        ) : (
          <div className="flex flex-col gap-5">
            <Tabs items={pestanas} value={actual} onValueChange={(id) => onSeccion(id as SeccionAjustes)} />
            <div role="tabpanel" aria-label={pestanas.find((p) => p.id === actual)?.label}>
              <Detalle seccion={actual} datos={datos} />
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

function Detalle({ seccion, datos }: { seccion: SeccionAjustes; datos: DatosAjustes }) {
  if (seccion === "tipos" && datos.tipos) return <SeccionTipos tipos={datos.tipos} responsables={datos.responsables} />;
  if (seccion === "horario" && datos.horario !== null)
    return (
      <div className="flex flex-col gap-4">
        <p className="text-sm text-body">
          {texto("When your agent can book. Each calendar can have its own; this one is used by those that don't change it. It doesn't change when the chat replies: that's in Settings.")}
        </p>
        <BusinessHoursForm pluginId={PLUGIN_ID} initialHours={datos.horario} />
      </div>
    );
  if (seccion === "agendas" && datos.agendas)
    return <SeccionAgendas datos={datos.agendas} bloqueado={datos.otroNegocio} puedeEscribir={datos.puedeEditarAgendas} />;
  return null;
}

function SeccionTipos({ tipos, responsables }: { tipos: DatosAjustes["tipos"] & object; responsables: Responsable[] }) {
  const [nuevo, setNuevo] = useState(false);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-body">{texto("The services your agent can book.")}</p>
        <Button variant="outline" onClick={() => setNuevo(true)}>
          {texto("New type")}
        </Button>
      </div>
      {tipos.length === 0 ? (
        <EmptyState title={texto("No appointment types yet")} description={texto("Create the first one (an assessment, a consultation) so your agent can book.")} />
      ) : (
        <ul className="flex flex-col overflow-hidden rounded-lg border border-border-soft">
          {tipos.map((t) => (
            <li key={t.id} className="flex items-center gap-3 border-t border-border-soft px-4 py-3 first:border-t-0">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-headline">{t.name}</p>
                <p className="truncate text-xs text-text-soft">
                  {t.active === false ? texto("{etiquetaDeDuracion} · {quienAtiende} · Inactive", { etiquetaDeDuracion: etiquetaDeDuracion(t.duration_minutes), quienAtiende: quienAtiende(t, responsables) }) : `${etiquetaDeDuracion(t.duration_minutes)} · ${quienAtiende(t, responsables)}`}
                </p>
              </div>
              <MenuTipo tipo={t} responsables={responsables} />
            </li>
          ))}
        </ul>
      )}
      <TipoDialog responsables={responsables} abierto={nuevo} onAbiertoChange={setNuevo} />
    </div>
  );
}
