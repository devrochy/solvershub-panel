"use client";

import { useState } from "react";

import { Card, CardContent } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import type { ValidacionDeModulo } from "@/lib/api/types";
import { toast } from "@/lib/toast-store";
import { t } from "@/lib/i18n";

/**
 * Las validaciones propias de un módulo (HU-CFG-14): comprueban que el asistente no diga que hizo algo que no
 * hizo. Encendida es lo normal; apagarla es del negocio. Cada interruptor guarda al momento y solo esa
 * validación del módulo (`PUT /admin/settings/guardrails`), sin tocar las de otros módulos.
 */
export function ValidacionesDelModulo({
  pluginId,
  validaciones,
  puedeEditar,
}: {
  pluginId: string;
  validaciones: ValidacionDeModulo[];
  puedeEditar: boolean;
}) {
  const [apagadas, setApagadas] = useState<string[]>(() => validaciones.filter((v) => v.disabled).map((v) => v.name));
  const [guardando, setGuardando] = useState(false);

  if (validaciones.length === 0) return null;

  async function cambiar(nombre: string, activa: boolean) {
    const nuevas = activa ? apagadas.filter((n) => n !== nombre) : [...apagadas, nombre];
    setGuardando(true);
    try {
      const res = await fetch("/api/settings/guardrails", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plugin_id: pluginId, disabled: nuevas }),
      });
      if (!res.ok) {
        const json = (await res.json().catch(() => ({}))) as { error?: string };
        toast.error(json.error ?? t("Couldn't save the validation."));
        return;
      }
      setApagadas(nuevas);
      toast.success(activa ? t("Validation turned on.") : t("Validation turned off."));
    } catch {
      toast.error(t("Couldn't save the validation."));
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Card>
      <CardContent className="flex flex-col gap-4 pt-5">
        <div>
          <h2 className="text-sm font-semibold text-headline">{t("Validations")}</h2>
          <p className="text-sm text-text-soft">
            {t("They check that the assistant doesn't claim it did something it didn't. You'd normally leave them on.")}
          </p>
        </div>
        <ul className="flex flex-col divide-y divide-border-soft">
          {validaciones.map((v) => {
            const activa = !apagadas.includes(v.name);
            const id = `validacion-${v.name}`;
            return (
              <li key={v.name} className="flex items-start justify-between gap-4 py-3 first:pt-0 last:pb-0">
                <label htmlFor={id} className="flex min-w-0 flex-col gap-0.5">
                  <span className="text-sm font-medium text-headline">{v.etiqueta}</span>
                  {v.explicacion && <span className="text-sm text-text-soft">{v.explicacion}</span>}
                </label>
                <Switch
                  id={id}
                  checked={activa}
                  disabled={!puedeEditar || guardando}
                  aria-label={activa ? t("{etiqueta}: on", { etiqueta: v.etiqueta }) : t("{etiqueta}: off", { etiqueta: v.etiqueta })}
                  onCheckedChange={(valor) => void cambiar(v.name, valor)}
                />
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}
