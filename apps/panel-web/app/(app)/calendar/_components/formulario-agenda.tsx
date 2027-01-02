"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

import { SelectorDeColor } from "@/components/domain/tipo-de-cita";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Field } from "@/components/ui/field";
import { FormFeedback } from "@/components/ui/form-feedback";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { AgendaCalendario } from "@/lib/api/types";
import { toast } from "@/lib/toast-store";
import { aliasesDeTexto } from "@/lib/calendario/agenda";
import { parseBusinessHours, serializeBusinessHours, type BusinessHours } from "@/lib/business-hours";

import { HorarioEditor } from "./business-hours-form";
import { t } from "@/lib/i18n";

/**
 * Alta o edición de una agenda (HU-CAL-08): el nombre es el que el asistente le dice al
 * cliente; la descripción y los alias le sirven para recomendar según lo que pide. Lo usan el
 * cajón de ajustes de Agenda y la ficha de la conexión de Google.
 */
export function FormularioAgenda({
  agenda,
  idBase = "ag",
  onSaved,
  onCancel,
  soloLectura = false,
}: {
  agenda?: AgendaCalendario;
  idBase?: string;
  onSaved?: () => void;
  onCancel?: () => void;
  soloLectura?: boolean;
}) {
  const router = useRouter();
  const [propio, setPropio] = useState(Boolean(agenda?.business_hours));
  const [activa, setActiva] = useState(agenda?.active ?? true);
  const [horas, setHoras] = useState<BusinessHours>(() => parseBusinessHours(agenda?.business_hours ?? ""));
  const [status, setStatus] = useState<{ loading?: boolean; error?: string }>({});

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const zona = String(data.get("timezone") ?? "").trim();
    const cuerpo: Record<string, unknown> = {
      name: String(data.get("name") ?? ""),
      description: String(data.get("description") ?? ""),
      aliases: aliasesDeTexto(String(data.get("aliases") ?? "")),
      ...(data.get("color") ? { color: String(data.get("color")) } : {}),
    };
    if (agenda) {
      if (zona) cuerpo.timezone = zona;
      else cuerpo.inherit_timezone = true;
      if (propio) cuerpo.business_hours = serializeBusinessHours(horas);
      else cuerpo.inherit_business_hours = true;
      if (!agenda.is_default) cuerpo.active = activa;
    } else {
      if (zona) cuerpo.timezone = zona;
      if (propio) cuerpo.business_hours = serializeBusinessHours(horas);
    }
    setStatus({ loading: true });
    const res = await fetch(agenda ? `/api/pack/calendar/calendars/${agenda.id}` : "/api/pack/calendar/calendars", {
      method: agenda ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(cuerpo),
    });
    const json = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) {
      setStatus({ error: json.error ?? t("Couldn't save the calendar.") });
      return;
    }
    setStatus({});
    // En un aviso y no en el formulario: `onSaved` lo desmonta y el texto no llegaba a verse.
    toast.success(agenda ? t("Calendar saved.") : t("Calendar created."));
    router.refresh();
    onSaved?.();
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <fieldset disabled={soloLectura} className="flex flex-col gap-4">
        <Field
          label={t("Name")}
          htmlFor={`${idBase}-name`}
          required
          help={t("It's what the assistant tells the customer (e.g. “Dr. Ana”, “North Branch”).")}
        >
          <Input id={`${idBase}-name`} name="name" required maxLength={60} defaultValue={agenda?.name ?? ""} />
        </Field>
        <Field
          label={t("Description")}
          htmlFor={`${idBase}-desc`}
          help={t("Who it's for or what it handles: helps the assistant recommend based on what the customer asks for.")}
        >
          <Textarea id={`${idBase}-desc`} name="description" rows={2} defaultValue={agenda?.description ?? ""} />
        </Field>
        <Field label={t("Aliases")} htmlFor={`${idBase}-alias`} help={t("Other ways to refer to it, separated by commas (e.g. doctor, north branch).")}>
          <Input id={`${idBase}-alias`} name="aliases" defaultValue={(agenda?.aliases ?? []).join(", ")} />
        </Field>
        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1.5 text-sm font-medium text-headline">Color</legend>
          <SelectorDeColor name="color" defaultValue={agenda?.color} idBase={`${idBase}-color`} />
        </fieldset>
        <Field
          label={t("Time zone")}
          htmlFor={`${idBase}-tz`}
          help={t("Empty = the business's{value}. E.g. America/Bogota.", { value: agenda ? ` (${agenda.timezone})` : "" })}
        >
          <Input id={`${idBase}-tz`} name="timezone" defaultValue={agenda?.own_timezone ?? ""} placeholder={t("The business's")} />
        </Field>
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-4">
            <label htmlFor={`${idBase}-propio`} className="flex flex-col">
              <span className="text-sm font-medium text-headline">{t("Own hours")}</span>
              <span className="text-xs text-text-soft">{t("Off, it uses the business hours.")}</span>
            </label>
            <Switch id={`${idBase}-propio`} checked={propio} onCheckedChange={setPropio} />
          </div>
          {propio && <HorarioEditor horas={horas} onChange={setHoras} idBase={`${idBase}-h`} />}
        </div>
        {agenda && !agenda.is_default && (
          <div className="flex items-center justify-between gap-4">
            <label htmlFor={`${idBase}-activa`} className="flex flex-col">
              <span className="text-sm font-medium text-headline">{t("Active")}</span>
              <span className="text-xs text-text-soft">{t("Your agent offers it to customers.")}</span>
            </label>
            <Switch id={`${idBase}-activa`} checked={activa} onCheckedChange={setActiva} />
          </div>
        )}
      </fieldset>
      <FormFeedback error={status.error} />
      {!soloLectura && (
        <div className="flex justify-end gap-2">
          {onCancel && (
            <Button type="button" variant="ghost" onClick={onCancel}>
              {t("Cancel")}
            </Button>
          )}
          <Button type="submit" variant="accent" loading={status.loading}>
            {agenda ? t("Save calendar") : t("Create calendar")}
          </Button>
        </div>
      )}
    </form>
  );
}
