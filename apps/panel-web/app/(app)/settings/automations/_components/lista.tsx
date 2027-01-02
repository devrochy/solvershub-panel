"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { useFormato } from "@/components/shell/formato";
import { Badge } from "@/components/ui/badge";
import { useConfirm } from "@/components/ui/confirm";
import { Switch } from "@/components/ui/switch";
import type { Automatizacion, AutomatizacionesResumen } from "@/lib/api/types";
import { localized, localizedList, t } from "@/lib/i18n";

const DIAS = localizedList(() => [t("Mon||lun"), t("Tue||mar"), t("Wed||mie"), t("Thu||jue"), t("Fri||vie"), t("Sat||sab"), t("Sun||dom")]);
const HORAS = Array.from({ length: 24 }, (_, i) => i);
const ESTADO: Record<NonNullable<Automatizacion["last_status"]>, string> = localized(() => ({
  success: t("Up to date"),
  failed: t("Failing"),
  skipped: t("Skipped"),
}));

type Cambios = { habilitada?: boolean; hora_local?: number | null; ventana?: Automatizacion["ventana"] };

function horario(item: Automatizacion): string {
  if (!item.habilitada) return t("Off");
  const partes: string[] = [];
  if (item.hora_local !== null) {
    partes.push(t("Every day at {padStart}:00", { padStart: String(item.hora_local).padStart(2, "0") }));
  }
  if (item.ventana) {
    const dias =
      item.ventana.dias.length === 7 ? "" : ` (${item.ventana.dias.map((d) => DIAS[d]).join(", ")})`;
    partes.push(t("Only from {desde} to {hasta}{dias}", { desde: item.ventana.desde, hasta: item.ventana.hasta, dias }));
  }
  return partes.length > 0 ? partes.join(" · ") : t("The system schedule");
}

export function ListaAutomatizaciones({
  items,
  resumen,
  puedeEditar,
  ajuste,
  onCambio,
}: {
  items: Automatizacion[];
  resumen: AutomatizacionesResumen;
  puedeEditar: boolean;
  /** Si la lista es la de un solo ajuste (cajón): el título del grupo y el enlace al propio pack sobran. */
  ajuste?: string;
  /** Qué hacer tras guardar. Sin él, se recarga la página (la ruta de siempre); en un cajón se vuelve a pedir la lista. */
  onCambio?: () => void;
}) {
  const router = useRouter();
  const confirmar = useConfirm();
  const { fechaHora } = useFormato();
  const [, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState<string | null>(null);

  async function guardar(item: Automatizacion, cambios: Cambios) {
    if (!puedeEditar || guardando) return;
    if (item.sensitive && cambios.habilitada !== undefined) {
      const encender = cambios.habilitada;
      const ok = await confirmar({
        title: encender ? t("Turn on “{label}”", { label: item.label }) : t("Turn off “{label}”", { label: item.label }),
        description: encender
          ? t("This automation touches money or messages customers. It will run at the next scheduled time.")
          : t("It will stop running for this business until you turn it back on."),
        confirmLabel: encender ? t("Turn on") : t("Turn off"),
        destructive: !encender,
      });
      if (!ok) return;
    }
    setError(null);
    setGuardando(item.name);
    const res = await fetch(`/api/automations/${encodeURIComponent(item.name)}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(cambios),
    });
    setGuardando(null);
    if (!res.ok) {
      const data = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
      setError(data?.error?.message ?? t("Couldn't save the automation."));
      return;
    }
    if (onCambio) onCambio();
    else startTransition(() => router.refresh());
  }

  const modulos = new Map<string, Automatizacion[]>();
  for (const item of items) {
    const lista = modulos.get(item.module) ?? [];
    lista.push(item);
    modulos.set(item.module, lista);
  }

  return (
    <div className="flex flex-col gap-6">
      <p className="text-sm text-body">
        {resumen.apagadas > 0 ? resumen.con_fallo > 0 ? t("{total} automations · {habilitadas} on · {apagadas} off · {con_fallo} with errors", { total: resumen.total, habilitadas: resumen.habilitadas, apagadas: resumen.apagadas, con_fallo: resumen.con_fallo }) : t("{total} automations · {habilitadas} on · {apagadas} off", { total: resumen.total, habilitadas: resumen.habilitadas, apagadas: resumen.apagadas }) : resumen.con_fallo > 0 ? t("{total} automations · {habilitadas} on · {con_fallo} with errors", { total: resumen.total, habilitadas: resumen.habilitadas, con_fallo: resumen.con_fallo }) : t("{total} automations · {habilitadas} on", { total: resumen.total, habilitadas: resumen.habilitadas })}
      </p>
      {error && (
        <p role="alert" className="rounded-md border border-status-danger-border bg-status-danger-bg px-4 py-3 text-sm text-status-danger-fg">
          {error}
        </p>
      )}
      {items.length === 0 && (
        <p className="rounded-lg border border-border-soft bg-surface px-4 py-6 text-sm text-text-soft">
          {t("Your plan and skills don't have any configurable automations yet.")}
        </p>
      )}
      {[...modulos.entries()].map(([modulo, crons]) => (
        <section key={modulo} className="flex flex-col gap-3" aria-labelledby={ajuste ? undefined : `modulo-${modulo}`}>
          {!ajuste && (
            <div className="flex flex-wrap items-baseline gap-3">
              <h2 id={`modulo-${modulo}`} className="text-sh-block font-display text-headline">
                {modulo}
              </h2>
              <span className="text-sm text-text-soft">
                {crons.length === 1 ? t("{length} automation", { length: crons.length }) : t("{length} automations", { length: crons.length })}
              </span>
            </div>
          )}
          <div className={ajuste ? "grid gap-3" : "grid gap-3 lg:grid-cols-2"}>
            {crons.map((item) => (
              <article key={item.name} className="flex flex-col gap-4 rounded-lg border border-border-soft bg-surface p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 flex-col gap-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-headline">{item.label}</span>
                      {item.sensitive && <Badge variant="info">{t("Reaches customers")}</Badge>}
                      {!item.configurable && <Badge variant="warning">{t("Always on")}</Badge>}
                    </span>
                    <span className="text-sm text-text-soft">{item.description}</span>
                  </div>
                  {item.configurable && (
                    <Switch
                      checked={item.habilitada}
                      disabled={!puedeEditar || guardando === item.name}
                      onCheckedChange={(v) => guardar(item, { habilitada: v })}
                      aria-label={item.habilitada ? t("Turn off {label}", { label: item.label }) : t("Turn on {label}", { label: item.label })}
                    />
                  )}
                </div>

                <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                  <div>
                    <dt className="text-text-soft">{t("Business hours")}</dt>
                    <dd className="text-body">{horario(item)}</dd>
                  </div>
                  <div>
                    <dt className="text-text-soft">{t("Next||proxima")}</dt>
                    <dd className="text-body">
                      {!item.habilitada ? t("Off") : item.next_run_at ? fechaHora(item.next_run_at) : "—"}
                    </dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-text-soft">{t("Last")}</dt>
                    <dd className="text-body">
                      {item.last_run_at
                        ? `${fechaHora(item.last_run_at)} · ${item.last_resumen ?? ESTADO[item.last_status ?? "success"]}`
                        : t("No runs")}
                    </dd>
                  </div>
                </dl>

                {item.admite_hora_local && (
                  <label className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="text-text-soft">{t("Local time")}</span>
                    <select
                      className="rounded-md border border-control-border bg-surface px-2 py-1 text-body"
                      value={item.hora_local_personalizada ? (item.hora_local ?? "") : ""}
                      disabled={!puedeEditar || !item.habilitada || guardando === item.name}
                      onChange={(e) =>
                        guardar(item, { hora_local: e.target.value === "" ? null : Number(e.target.value) })
                      }
                    >
                      <option value="">
                        {t("System default{value}", { value: item.hora_local_por_defecto !== null
                          ? ` (${String(item.hora_local_por_defecto).padStart(2, "0")}:00)`
                          : "" })}
                      </option>
                      {HORAS.map((h) => (
                        <option key={h} value={h}>
                          {String(h).padStart(2, "0")}:00
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                {item.admite_ventana && (
                  <VentanaEditor
                    item={item}
                    disabled={!puedeEditar || !item.habilitada || guardando === item.name}
                    onGuardar={(ventana) => guardar(item, { ventana })}
                  />
                )}

                <div className="flex flex-wrap items-center gap-4">
                  <Link
                    href={`/settings/automations/${encodeURIComponent(item.name)}`}
                    className="text-sm font-medium text-focus underline-offset-4 hover:underline"
                  >
                    {t("View history")}
                  </Link>
                  {item.pack && item.parametros.length > 0 && item.pack !== ajuste && (
                    <Link
                      href={`/skills/${encodeURIComponent(item.pack)}`}
                      className="text-sm font-medium text-focus underline-offset-4 hover:underline"
                    >
                      {t("Configure {parametros}", { parametros: item.parametros.join(", ") })}
                    </Link>
                  )}
                </div>
              </article>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

function VentanaEditor({
  item,
  disabled,
  onGuardar,
}: {
  item: Automatizacion;
  disabled: boolean;
  onGuardar: (ventana: Automatizacion["ventana"]) => void;
}) {
  const [desde, setDesde] = useState(item.ventana?.desde ?? "08:00");
  const [hasta, setHasta] = useState(item.ventana?.hasta ?? "18:00");
  const [dias, setDias] = useState<number[]>(item.ventana?.dias ?? [0, 1, 2, 3, 4, 5, 6]);

  function alternarDia(dia: number) {
    setDias((actual) => (actual.includes(dia) ? actual.filter((d) => d !== dia) : [...actual, dia].sort()));
  }

  return (
    <fieldset className="flex flex-col gap-2 rounded-md border border-border-soft p-3" disabled={disabled}>
      <legend className="px-1 text-sm text-text-soft">{t("Time window (local time)")}</legend>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <label className="flex items-center gap-1">
          <span className="text-text-soft">{t("From")}</span>
          <input
            type="time"
            value={desde}
            onChange={(e) => setDesde(e.target.value)}
            className="rounded-md border border-control-border bg-surface px-2 py-1"
          />
        </label>
        <label className="flex items-center gap-1">
          <span className="text-text-soft">{t("To")}</span>
          <input
            type="time"
            value={hasta}
            onChange={(e) => setHasta(e.target.value)}
            className="rounded-md border border-control-border bg-surface px-2 py-1"
          />
        </label>
      </div>
      <div className="flex flex-wrap gap-2 text-xs">
        {DIAS.map((dia, i) => (
          <label key={dia} className="flex items-center gap-1">
            <input type="checkbox" checked={dias.includes(i)} onChange={() => alternarDia(i)} />
            <span className="capitalize">{dia}</span>
          </label>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="rounded-md border border-control-border px-3 py-1 text-sm font-medium hover:bg-bg-deep"
          onClick={() => onGuardar({ desde, hasta, dias })}
        >
          {t("Save window")}
        </button>
        {item.ventana && (
          <button
            type="button"
            className="rounded-md px-3 py-1 text-sm text-text-soft underline-offset-4 hover:underline"
            onClick={() => onGuardar(null)}
          >
            {t("Remove window")}
          </button>
        )}
      </div>
    </fieldset>
  );
}
