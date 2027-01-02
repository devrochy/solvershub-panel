"use client";

import { AlertCircle } from "lucide-react";

import { HorarioSemanal } from "@/components/domain/editor-de-franjas";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { InputNumero } from "@/components/ui/input-numero";
import { ListaDeFrases } from "@/components/ui/lista-de-frases";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import type { OpcionConfig } from "@/lib/api/types";
import { ayudaDeOpcion, dependencia, etiquetaDeValor, valoresConActual } from "@/lib/catalogo-config";
import { valorEnPalabras } from "@/lib/configuracion-resumen";
import { CALIDEZ_ETIQUETAS } from "@/lib/onboarding";
import { type Pendiente } from "@/lib/frases-pendientes";
import type { Franja } from "@/lib/horario-atencion";
import { localizedList, t } from "@/lib/i18n";

/** Monedas más usadas por los negocios; una guardada que no esté se agrega a la lista (CFG-10). */
const MONEDAS = localizedList(() => [
  { valor: "COP", etiqueta: t("Colombian peso (COP)") },
  { valor: "USD", etiqueta: t("US dollar (USD)") },
  { valor: "MXN", etiqueta: t("Mexican peso (MXN)") },
  { valor: "PEN", etiqueta: t("Peruvian sol (PEN)") },
  { valor: "CLP", etiqueta: t("Chilean peso (CLP)") },
  { valor: "ARS", etiqueta: t("Argentine peso (ARS)") },
  { valor: "EUR", etiqueta: "Euro (EUR)" },
]);

type Valores = Record<string, unknown>;

/**
 * Un campo de Configuración pintado desde el catálogo (SPEC-37): etiqueta, ayuda, rango y
 * valores los trae la opción; aquí solo se elige el control según su tipo. Si depende de otra
 * opción que no se cumple, se muestra apagado con el motivo.
 */
export function CampoOpcion({
  opcion,
  valores,
  onChange,
  error,
  ayudaExtra,
  etiquetaDe,
  onPendiente,
}: {
  opcion: OpcionConfig;
  valores: Valores;
  onChange: (clave: string, valor: unknown) => void;
  error?: string;
  /** Ayuda que depende del estado actual (p. ej. el mensaje por defecto fuera de horario). */
  ayudaExtra?: string;
  /** Etiqueta de otra opción del catálogo, para el enlace «Ir a …» cuando esta depende de ella. */
  etiquetaDe?: (clave: string) => string | undefined;
  /** Texto escrito y no agregado de una lista de textos, para sumarlo al guardar. */
  onPendiente?: (pendiente: Pendiente | null) => void;
}) {
  const { clave } = opcion;
  const valor = valores[clave];
  const dep = dependencia(opcion, valores);
  const bloqueado = opcion.solo_lectura || !dep.activa;
  const ayuda = dep.activa ? (ayudaExtra ?? ayudaDeOpcion(opcion)) : dep.motivo;
  const enlace = !dep.activa && dep.de ? (
    <a href={`#${dep.de}`} className="underline underline-offset-2">
      {t("Go to “{etiquetaDe}”", { etiquetaDe: etiquetaDe?.(dep.de) ?? dep.de })}
    </a>
  ) : null;

  // Una opción que el backend marca como solo lectura se lee como dato, no como un control roto:
  // el foco de teclado no la salta y la persona ve su valor y por qué no se edita.
  if (opcion.solo_lectura) {
    return (
      <div className="flex flex-col gap-1">
        <span className="text-sh-label font-medium text-body">{opcion.etiqueta}</span>
        <span className="text-sm text-headline">{valorEnPalabras(opcion, valor) || "—"}</span>
        <span className="text-sh-label text-text-soft">
          {ayuda}
          {enlace}
        </span>
      </div>
    );
  }

  if (opcion.tipo === "booleano") {
    return (
      <label className="flex flex-col gap-1 text-sm text-headline">
        <span className="flex items-center gap-3">
          <Switch
            checked={valor === true}
            disabled={bloqueado}
            onCheckedChange={(checked) => onChange(clave, checked)}
            aria-label={opcion.etiqueta}
          />
          {opcion.etiqueta}
        </span>
        <span className="pl-11 text-sh-label text-text-soft">
          {error ?? ayuda}
          {enlace}
        </span>
      </label>
    );
  }

  if (opcion.tipo === "elegir_varias") {
    const apagadas = Array.isArray(valor) ? (valor as string[]) : [];
    const posibles = opcion.valores ?? [];
    if (posibles.length === 0) return null;
    return (
      <fieldset className="flex flex-col gap-3">
        <legend className="text-sh-label font-medium text-body">{opcion.etiqueta}</legend>
        <p className="text-sh-label text-text-soft">
          {ayuda}
          {enlace}
        </p>
        <div className="flex flex-col gap-3">
          {posibles.map((posible) => {
            const activa = !apagadas.includes(posible.valor);
            return (
              <label key={posible.valor} className="flex items-start gap-2.5 text-sm text-headline">
                <Switch
                  checked={activa}
                  disabled={bloqueado}
                  onCheckedChange={(checked) =>
                    onChange(clave, checked ? apagadas.filter((g) => g !== posible.valor) : [...apagadas, posible.valor])
                  }
                  aria-label={`${opcion.etiqueta}: ${posible.etiqueta}`}
                />
                <span className="flex flex-col">
                  {posible.etiqueta}
                  {/* Qué evita esta validación (la declara el pack o el core, SPEC-37). */}
                  {posible.nota && <span className="text-sh-label text-text-soft">{posible.nota}</span>}
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>
    );
  }

  if (opcion.tipo === "franjas") {
    return (
      <fieldset
        className="flex flex-col gap-1.5"
        aria-describedby={error || ayuda ? `${clave}-mensaje` : undefined}
      >
        <legend className="p-0 text-sh-label text-body">{opcion.etiqueta}</legend>
        <HorarioSemanal
          id={clave}
          franjas={Array.isArray(valor) ? (valor as Franja[]) : []}
          modoInformativo={valores.business_hours_mode === "informativo"}
          disabled={bloqueado}
          onChange={(franjas) => onChange(clave, franjas)}
        />
        {error ? (
          <p id={`${clave}-mensaje`} role="alert" className="flex items-start gap-1 text-xs text-status-danger-fg">
            <AlertCircle className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden />
            {error}
          </p>
        ) : ayuda ? (
          <p id={`${clave}-mensaje`} className="text-xs text-text-soft">
            {ayuda}
            {enlace}
          </p>
        ) : enlace ? (
          <p className="text-xs text-text-soft">{enlace}</p>
        ) : null}
      </fieldset>
    );
  }

  return (
    <>
      <Field label={opcion.etiqueta} htmlFor={clave} help={ayuda} error={error}>
        {control()}
      </Field>
      {enlace && <p className="mt-1 text-sh-label text-text-soft">{enlace}</p>}
    </>
  );

  function control() {
    switch (opcion.tipo) {
      case "elegir_una": {
        const actual = String(valor ?? "");
        return (
          <Select id={clave} value={actual} disabled={bloqueado} onChange={(e) => onChange(clave, e.target.value)}>
            {valoresConActual(opcion, actual).map((v) => (
              <option key={v.valor} value={v.valor}>
                {etiquetaDeValor(v)}
              </option>
            ))}
          </Select>
        );
      }
      case "entero":
      case "decimal": {
        // Un rango corto de enteros (la calidez, de 0 a 5) se elige tocando, no escribiendo (CFG-10).
        const min = opcion.minimo ?? null;
        const max = opcion.maximo ?? null;
        const esCalidez = opcion.clave === "persona_warmth";
        if (opcion.tipo === "entero" && min !== null && max !== null && (esCalidez || max - min <= 4)) {
          const puntos = Array.from({ length: max - min + 1 }, (_, i) => String(min + i));
          const etiqueta = (p: string) =>
            esCalidez ? `${p} · ${CALIDEZ_ETIQUETAS[Number(p)] ?? p}` : p;
          return (
            <SegmentedControl
              label={opcion.etiqueta}
              options={puntos.map((p) => ({ value: p, label: etiqueta(p) }))}
              value={String(valor ?? min)}
              onChange={bloqueado ? undefined : (v) => onChange(clave, Number(v))}
              className="self-start"
            />
          );
        }
        return (
          <InputNumero
            id={clave}
            min={opcion.minimo ?? undefined}
            max={opcion.maximo ?? undefined}
            decimal={opcion.tipo === "decimal"}
            step={opcion.tipo === "decimal" ? 0.1 : 1}
            disabled={bloqueado}
            value={Number(valor ?? 0)}
            onValueChange={(n) => onChange(clave, n)}
          />
        );
      }
      case "texto_largo":
        return (
          <Textarea
            id={clave}
            rows={4}
            disabled={bloqueado}
            placeholder={opcion.ejemplo || undefined}
            value={String(valor ?? "")}
            onChange={(e) => onChange(clave, e.target.value)}
          />
        );
      case "lista_de_textos":
        return (
          <ListaDeFrases
            id={clave}
            frases={Array.isArray(valor) ? (valor as string[]) : []}
            onChange={(frases) => onChange(clave, frases)}
            placeholder={t("Type and press Enter")}
            agregarLabel={t("Add")}
            minLargo={2}
            max={100}
            onPendiente={onPendiente}
            disabled={bloqueado}
            invalido={Boolean(error)}
            describedBy={error || ayuda ? `${clave}-mensaje` : undefined}
          />
        );
      default:
        if (clave === "currency") {
          const actual = String(valor ?? "");
          const lista = MONEDAS.some((m) => m.valor === actual) || !actual ? MONEDAS : [...MONEDAS, { valor: actual, etiqueta: actual }];
          return (
            <Select id={clave} value={actual} disabled={bloqueado} onChange={(e) => onChange(clave, e.target.value)}>
              {lista.map((m) => (
                <option key={m.valor} value={m.valor}>
                  {m.etiqueta}
                </option>
              ))}
            </Select>
          );
        }
        return (
          <Input
            id={clave}
            disabled={bloqueado}
            placeholder={opcion.ejemplo || undefined}
            value={String(valor ?? "")}
            onChange={(e) => onChange(clave, e.target.value)}
          />
        );
    }
  }
}
