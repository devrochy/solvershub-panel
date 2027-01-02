"use client";

import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";

import { AvisoGoogle } from "@/components/domain/aviso-google";
import { MenuDeFila } from "@/components/domain/menu-de-fila";
import { MuestraDeColor } from "@/components/domain/tipo-de-cita";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm";
import { DropdownMenuItem, DropdownMenuLinkItem } from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/ui/empty-state";
import { FormFeedback } from "@/components/ui/form-feedback";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import type { AgendaCalendario, ListaDeAgendas } from "@/lib/api/types";

import { FormularioAgenda } from "./formulario-agenda";
import { t } from "@/lib/i18n";

/** Destino de «Conectar otra cuenta»: vuelve al cajón de Agendas con el aviso de Google. */
const CONECTAR_OTRA = `/api/calendar/oauth?next=${encodeURIComponent("/calendar?ajustes=agendas")}`;

/**
 * Agendas del negocio (HU-CAL-08): cada una tiene el nombre que el asistente le dice al
 * cliente. Una cuenta de Google es una agenda; para otro calendario se conecta otra cuenta.
 * Con 2 o más agendas el cliente elige con cuál quiere la cita (se puede apagar).
 */
export function SeccionAgendas({
  datos,
  bloqueado,
  puedeEscribir,
}: {
  datos: ListaDeAgendas;
  /** `?tenant=` pidió otro negocio: conectar guardaría la cuenta en el activo. */
  bloqueado: boolean;
  puedeEscribir: boolean;
}) {
  const router = useRouter();
  // El cajón tapa el aviso de la página: el resultado de Google (`?google=`) se repite aquí.
  const google = useSearchParams().get("google") ?? undefined;
  const [editando, setEditando] = useState<string | "nueva" | null>(null);
  const [modo, setModo] = useState(datos.multi_agenda_modo);
  const [estado, setEstado] = useState<{ error?: string; success?: string }>({});
  const activas = datos.calendars.filter((a) => a.active);

  async function cambiarModo(encendido: boolean) {
    const nuevo = encendido ? "cliente_elige" : "desactivado";
    const previo = modo;
    setModo(nuevo);
    setEstado({});
    const actual = await fetch("/api/plugins/pack_calendar").then((r) => r.json().catch(() => null));
    const res = await fetch("/api/plugins/pack_calendar", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ values: { ...((actual?.values as Record<string, unknown>) ?? {}), multi_agenda_modo: nuevo } }),
    });
    if (!res.ok) {
      setModo(previo);
      setEstado({ error: t("Couldn't save the change.") });
      return;
    }
    setEstado({ success: encendido ? t("The customer chooses who.") : t("Everything goes to the main calendar.") });
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-5">
      <p className="text-sm text-body">
        {t("One calendar per person or room that takes appointments. Each has its own availability and color on the calendar.")}
      </p>
      <div className="flex items-start justify-between gap-4 rounded-lg border border-border-soft bg-surface-2 p-4">
        <div className="flex flex-col gap-0.5">
          <label htmlFor="multi-agenda" className="text-sm font-medium text-headline">
            {t("The customer chooses who")}
          </label>
          <p className="text-sm text-body">
            {t("Your agent asks who they want the appointment with and tells them who's free at that time. Off, everything goes to the main calendar.")}
          </p>
          {activas.length < 2 && modo === "cliente_elige" && (
            <p className="text-sm text-text-soft">{t("Turns on once there are at least 2 active calendars.")}</p>
          )}
        </div>
        <Switch
          id="multi-agenda"
          aria-label={t("The customer chooses who")}
          checked={modo === "cliente_elige"}
          disabled={!puedeEscribir}
          onCheckedChange={(v) => void cambiarModo(v)}
        />
      </div>
      <FormFeedback error={estado.error} success={estado.success} />

      {datos.calendars.length === 0 ? (
        <EmptyState
          title={t("No calendars yet")}
          description={t("Create the business calendar or connect a Google Calendar, and your agent starts booking.")}
        />
      ) : (
        <ul className="flex flex-col overflow-hidden rounded-lg border border-border-soft">
          {datos.calendars.map((a) => (
            <li key={a.id} className="border-t border-border-soft first:border-t-0">
              <FilaAgenda
                agenda={a}
                otras={datos.calendars.filter((o) => o.id !== a.id && o.active)}
                abierta={editando === a.id}
                puedeEscribir={puedeEscribir}
                onEditar={() => setEditando(editando === a.id ? null : a.id)}
              />
              {editando === a.id && (
                <div className="border-t border-border-soft p-3">
                  <FormularioAgenda
                    agenda={a}
                    idBase={`ag-${a.id}`}
                    soloLectura={!puedeEscribir}
                    onSaved={() => setEditando(null)}
                    onCancel={() => setEditando(null)}
                  />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      <AvisoGoogle codigo={google} />

      {puedeEscribir && (
        <div className="flex flex-wrap gap-2">
          {bloqueado ? (
            <Button variant="ghost" disabled>
              {t("Connect with Google")}
            </Button>
          ) : (
            <Button asChild variant="ghost">
              {/* `<a>` y no `<Link>`: el prefetch de Next llamaba al inicio del OAuth y renovaba el
                  `state` (HU-CAL-07). */}
              <a href={CONECTAR_OTRA}>{t("Connect with Google")}</a>
            </Button>
          )}
          <Button variant="outline" onClick={() => setEditando(editando === "nueva" ? null : "nueva")}>
            <Plus className="h-4 w-4" aria-hidden /> {t("Add calendar")}
          </Button>
        </div>
      )}
      {editando === "nueva" && (
        <div className="rounded-lg border border-border-soft p-4">
          <FormularioAgenda idBase="ag-nueva" onSaved={() => setEditando(null)} onCancel={() => setEditando(null)} />
        </div>
      )}
    </div>
  );
}

function FilaAgenda({
  agenda,
  otras,
  abierta,
  puedeEscribir,
  onEditar,
}: {
  agenda: AgendaCalendario;
  otras: AgendaCalendario[];
  abierta: boolean;
  puedeEscribir: boolean;
  onEditar: () => void;
}) {
  const router = useRouter();
  const confirm = useConfirm();
  const [moverA, setMoverA] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function eliminar(destino?: string) {
    const ok = await confirm({
      title: t("Delete “{name}”", { name: agenda.name }),
      description:
        agenda.source === "google"
          ? t("The calendar is removed from the module. The Google account stays connected: disconnect it from Connections.")
          : t("The calendar is removed. This action can't be undone."),
      confirmLabel: t("Delete"),
      destructive: true,
    });
    if (!ok) return;
    const res = await fetch(`/api/pack/calendar/calendars/${agenda.id}/delete`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(destino ? { move_to: destino } : {}),
    });
    const json = res.ok ? {} : ((await res.json().catch(() => ({}))) as { error?: string; code?: string });
    if (json.code === "agenda_con_citas") {
      setMoverA(otras[0]?.id ?? "");
      setError(t("It has upcoming appointments: choose which calendar to move them to before deleting it."));
      return;
    }
    if (!res.ok) {
      // Un choque (`citas_en_conflicto`) dice cuáles citas son; el selector sigue a la vista para elegir otra agenda.
      setError(json.error ?? t("Couldn't delete the calendar."));
      return;
    }
    router.refresh();
  }

  const origen =
    agenda.source === "google" ? t("Connected with Google{value}", { value: agenda.account_email ? ` · ${agenda.account_email}` : "" }) : t("Built-in calendar");

  return (
    <div className="flex flex-col gap-2 px-4 py-3">
      <div className="flex items-center gap-3">
        <MuestraDeColor color={agenda.color} />
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-headline">
            {agenda.name}
            {agenda.is_default && <Badge variant="info">{t("Main")}</Badge>}
            {!agenda.active && <Badge variant="neutral">{t("Inactive||inactiva")}</Badge>}
            {agenda.source === "google" && !agenda.connected && <Badge variant="warning">{t("No connection")}</Badge>}
          </p>
          <p className="truncate text-xs text-text-soft">
            {origen}
            {agenda.description ? ` · ${agenda.description}` : ""}
          </p>
        </div>
        <MenuDeFila etiqueta={t("More actions for {name}", { name: agenda.name })}>
          <DropdownMenuItem icon={<Pencil />} onSelect={onEditar}>
            {abierta ? t("Close editing") : puedeEscribir ? t("Edit") : t("View details")}
          </DropdownMenuItem>
          {agenda.source === "google" && agenda.connection_id && (
            <DropdownMenuLinkItem href={`/connections/${agenda.connection_id}`}>
              {t("View the Google connection")}
            </DropdownMenuLinkItem>
          )}
          {puedeEscribir && !agenda.is_default && (
            <DropdownMenuItem icon={<Trash2 />} tone="danger" onSelect={() => void eliminar()}>
              {t("Delete")}
            </DropdownMenuItem>
          )}
        </MenuDeFila>
      </div>
      <FormFeedback error={error} />
      {moverA !== null && otras.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <Select aria-label={t("Move appointments to")} value={moverA} onChange={(e) => setMoverA(e.target.value)} className="w-56">
            {otras.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </Select>
          <Button variant="outline" onClick={() => void eliminar(moverA)}>
            {t("Move appointments and delete")}
          </Button>
        </div>
      )}
    </div>
  );
}
