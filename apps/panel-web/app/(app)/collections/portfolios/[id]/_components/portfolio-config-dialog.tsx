"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { FormFeedback } from "@/components/ui/form-feedback";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { localized, localizedList, t } from "@/lib/i18n";

type Tipo = "int" | "num" | "bool" | "select";
type Campo = { name: string; label: string; tipo: Tipo; seccion: string; opciones?: string[]; ayuda?: string; defecto?: number };

/** Espejo de _CONFIG_FIELDS del panel clásico (agrupado para el formulario). */
const CAMPOS: Campo[] = localizedList(() => [
  { name: "cuotas_minimas_prestamo", label: t("Minimum loan installments"), tipo: "int", seccion: t("Loans") },
  { name: "cuotas_atraso_umbral", label: t("Late installments threshold"), tipo: "int", seccion: t("Loans") },
  { name: "manejo_cupo_activo", label: t("Credit limit management active"), tipo: "bool", seccion: t("Loans") },
  { name: "cupo_default", label: t("Default limit"), tipo: "num", seccion: t("Loans") },
  { name: "recargo_activo", label: t("Surcharge active"), tipo: "bool", seccion: t("Loans") },
  { name: "bloquear_cambio_interes", label: t("Lock interest changes"), tipo: "bool", seccion: t("Loans") },
  {
    name: "permitir_cambio_fecha_prestamo",
    label: t("Allow changing the loan date"),
    tipo: "bool",
    seccion: t("Loans"),
  },
  { name: "comision_activa", label: t("Commission active"), tipo: "bool", seccion: t("Settlement") },
  { name: "comision_porcentaje", label: t("Commission %"), tipo: "num", seccion: t("Settlement") },
  {
    name: "periodo_liquidacion",
    label: t("Settlement period"),
    tipo: "select",
    seccion: t("Settlement"),
    opciones: ["diario", "semanal", "quincenal", "mensual"],
  },
  { name: "mostrar_fecha_ultima_liquidada", label: t("Show last settlement date"), tipo: "bool", seccion: t("APK visibility") },
  { name: "mostrar_caja", label: t("Show cash register"), tipo: "bool", seccion: t("APK visibility") },
  { name: "mostrar_cobrado_liquidada", label: t("Show settled collections"), tipo: "bool", seccion: t("APK visibility") },
  { name: "mostrar_prestamos", label: t("Show loans"), tipo: "bool", seccion: t("APK visibility") },
  { name: "mostrar_cobro_estimado", label: t("Show estimated collections"), tipo: "bool", seccion: t("APK visibility") },
  { name: "ocultar_cartera", label: t("Hide portfolio"), tipo: "bool", seccion: t("APK visibility") },
  { name: "eliminar_prestamos_apk", label: t("APK: delete loans"), tipo: "bool", seccion: t("APK permissions") },
  { name: "eliminar_pagos_apk", label: t("APK: delete payments"), tipo: "bool", seccion: t("APK permissions") },
  { name: "eliminar_abonos_apk", label: t("APK: delete partial payments"), tipo: "bool", seccion: t("APK permissions") },
  { name: "eliminar_gastos_apk", label: t("APK: delete expenses"), tipo: "bool", seccion: t("APK permissions") },
  { name: "eliminar_inyeccion_apk", label: t("APK: delete cash injections"), tipo: "bool", seccion: t("APK permissions") },
  { name: "registrar_inyeccion_apk", label: t("APK: record cash injections"), tipo: "bool", seccion: t("APK permissions") },
  { name: "generar_reportes_apk", label: t("APK: generate reports"), tipo: "bool", seccion: t("APK permissions") },
  { name: "reconocimiento_facial_activo", label: t("Facial recognition"), tipo: "bool", seccion: t("Controls") },
  { name: "registro_documento_cliente", label: t("Customer ID document capture"), tipo: "bool", seccion: t("Controls") },
  { name: "bloqueo_automatico_clientes", label: t("Automatic customer blocking"), tipo: "bool", seccion: t("Controls") },
  { name: "borrar_clientes_sin_deuda", label: t("Delete customers with no debt"), tipo: "bool", seccion: t("Controls") },
  {
    name: "dias_no_laborables",
    label: t("Non-working days"),
    tipo: "select",
    seccion: t("Operations & notices"),
    opciones: ["solo_domingos", "domingos_y_feriados"],
  },
  {
    name: "dias_anticipacion_notificacion",
    label: t("Days of advance notification"),
    tipo: "int",
    seccion: t("Operations & notices"),
  },
  { name: "aviso_dia_cobro", label: t("Notice on collection day"), tipo: "bool", seccion: t("Operations & notices") },
  {
    name: "umbral_mora_notificacion",
    label: t("Past-due threshold for notifying"),
    tipo: "int",
    seccion: t("Operations & notices"),
  },
  { name: "ruta_habilitada", label: t("Route enabled (feature)"), tipo: "bool", seccion: t("Operations & notices") },
  {
    name: "radio_zona_m",
    label: t("Collection zone radius (meters)"),
    tipo: "int",
    seccion: t("Operations & notices"),
    defecto: 150,
    ayuda: t("If the collector records a visit farther from the customer, it's flagged and you're notified. It doesn't block the collection. Between 20 and 5000."),
  },
]);

const DESCRIPCION_SECCION: Record<string, string> = localized(() => ({
  [t("Loans")]: t("Settings the agent uses to offer loans and limits."),
  [t("Settlement")]: t("The collector's commission and how often cash is settled."),
  [t("Operations & notices")]: t("Non-working days, collection and past-due notices, and whether the route is enabled."),
  [t("APK visibility")]: t("What information the collector sees in the field app."),
  [t("APK permissions")]: t("Destructive actions enabled from the field app."),
  [t("Controls")]: t("Automatic and identity checks for customers."),
}));

const SECCIONES = localizedList(() => [
  t("Loans"),
  t("Settlement"),
  t("Operations & notices"),
  t("APK visibility"),
  t("APK permissions"),
  t("Controls"),
]);

/** Configuración de la cartera (los campos del clásico y el radio de zona). */
export function PortfolioConfigDialog({
  portfolioId,
  values,
  trigger,
}: {
  portfolioId: string;
  values: Record<string, unknown>;
  trigger: ReactNode;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [estado, setEstado] = useState<Record<string, boolean>>({});
  const [status, setStatus] = useState<{ loading?: boolean; error?: string }>({});

  function esActivo(campo: Campo): boolean {
    if (campo.tipo === "bool") {
      return estado[campo.name] ?? Boolean(values[campo.name]);
    }
    return false;
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const payload: Record<string, unknown> = {};
    for (const campo of CAMPOS) {
      if (campo.tipo === "bool") {
        payload[campo.name] = esActivo(campo);
      } else if (campo.tipo === "select") {
        payload[campo.name] = String(data.get(campo.name) ?? "");
      } else {
        payload[campo.name] = Number(data.get(campo.name) ?? 0);
      }
    }
    setStatus({ loading: true });
    const res = await fetch(`/api/pack/cobranza/portfolios/${portfolioId}/config`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ values: payload }),
    });
    setStatus({ loading: false });
    if (!res.ok) {
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      setStatus({ error: json.error ?? t("Couldn't save the settings.") });
      return;
    }
    setOpen(false);
    router.refresh();
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent
        title={t("Portfolio settings")}
        description={t("Loans, settlement, notices, visibility and field app permissions.")}
        className="max-h-[85vh] overflow-y-auto"
      >
        <form onSubmit={onSubmit} className="flex flex-col gap-5">
          {SECCIONES.map((seccion) => (
            <fieldset key={seccion} className="flex flex-col gap-3">
              <legend className="pb-1 text-sh-caption font-medium tracking-[0.06em] text-text-soft uppercase">
                {seccion}
              </legend>
              {DESCRIPCION_SECCION[seccion] && (
                <p className="text-xs text-text-soft">{DESCRIPCION_SECCION[seccion]}</p>
              )}
              {CAMPOS.filter((campo) => campo.seccion === seccion).map((campo) =>
                campo.tipo === "bool" ? (
                  <label key={campo.name} className="flex items-center justify-between gap-3 text-sm">
                    <span className="text-body">{campo.label}</span>
                    <Switch
                      checked={esActivo(campo)}
                      onCheckedChange={(valor) =>
                        setEstado((previo) => ({ ...previo, [campo.name]: valor }))
                      }
                    />
                  </label>
                ) : campo.tipo === "select" ? (
                  <Field key={campo.name} label={campo.label} htmlFor={campo.name}>
                    <Select
                      id={campo.name}
                      name={campo.name}
                      defaultValue={String(values[campo.name] ?? campo.opciones?.[0] ?? "")}
                    >
                      {(campo.opciones ?? []).map((opcion) => (
                        <option key={opcion} value={opcion}>
                          {opcion.replaceAll("_", " ")}
                        </option>
                      ))}
                    </Select>
                  </Field>
                ) : (
                  <Field key={campo.name} label={campo.label} htmlFor={campo.name} help={campo.ayuda}>
                    <Input
                      id={campo.name}
                      name={campo.name}
                      type="number"
                      step={campo.tipo === "num" ? "0.01" : "1"}
                      defaultValue={Number(values[campo.name] ?? campo.defecto ?? 0)}
                    />
                  </Field>
                ),
              )}
            </fieldset>
          ))}
          <div className="flex items-center gap-3">
            <Button type="submit" disabled={status.loading}>
              {status.loading ? t("Saving…") : t("Save settings")}
            </Button>
            <FormFeedback error={status.error} />
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
