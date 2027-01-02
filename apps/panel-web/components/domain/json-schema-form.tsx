"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";

import { ResultadoConPlan } from "@/components/domain/aviso-limite-de-plan";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { FormFeedback } from "@/components/ui/form-feedback";
import { Input } from "@/components/ui/input";
import { InputPassword } from "@/components/ui/input-password";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/lib/toast-store";
import { mensajeDeRango, mensajeEntero, mensajeNumero, mensajeObligatorio } from "@/lib/validacion-nativa";
import { quoted, t } from "@/lib/i18n";

/**
 * Renderer de formularios desde JSON Schema v2 (HU-FWK-08).
 *
 * Soporta:
 *   - `anyOf` con `null` → campo opcional (nullable).
 *   - `array` de strings o números → lista de una por línea; de objetos → JSON, validado al enviar.
 *   - `object` → JSON en un textarea, validado al enviar.
 *   - `enum` (+ `x-enumLabels`) → select con etiqueta legible.
 *   - `format: textarea` → textarea.
 *   - `x-widget` → fuerza el control (`textarea` | `list` | `json`).
 *   - `x-group` → agrupa campos bajo un encabezado.
 *   - Errores por campo del backend (`error.fields`).
 *   - Validación propia en español (obligatorio, rango, entero), sin la burbuja nativa del
 *     navegador, que sale en el idioma del navegador (HU-UX-13). Por eso el `<form>` lleva `noValidate`.
 */
type JsonSchema = {
  title?: string;
  description?: string;
  type?: string;
  properties?: Record<string, JsonSchema>;
  required?: string[];
  enum?: unknown[];
  default?: unknown;
  format?: string;
  minimum?: number;
  maximum?: number;
  writeOnly?: boolean;
  anyOf?: JsonSchema[];
  items?: JsonSchema;
  "x-enumLabels"?: string[] | Record<string, string>;
  "x-widget"?: string;
  "x-group"?: string;
};

function humanize(name: string): string {
  const spaced = name.replace(/_/g, " ");
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

/** Rótulo del campo: su `title`, salvo que sea el mismo nombre técnico («wompi_public_key»), que se lee en palabras. */
function rotulo(name: string, prop: JsonSchema): string {
  return prop.title && prop.title !== name ? prop.title : humanize(name);
}

const isSecret = (prop: JsonSchema) => Boolean(prop.writeOnly) || prop.format === "password";

/** Desenvuelve `anyOf`/`oneOf` con `null` en un tipo efectivo + `nullable`. */
export function effType(prop: JsonSchema): { type: string; nullable: boolean; source: JsonSchema } {
  if (prop.type) return { type: prop.type, nullable: false, source: prop };
  const variantes = prop.anyOf ?? [];
  const noNull = variantes.filter((v) => v.type !== "null");
  if (noNull.length === 1) {
    return { type: noNull[0].type ?? "string", nullable: true, source: { ...prop, ...noNull[0] } };
  }
  return { type: "string", nullable: false, source: prop };
}

/** Lista de objetos: no cabe en «uno por línea» (se pintaba «[object Object]»), se edita como JSON. */
const esListaDeObjetos = (prop: JsonSchema) => {
  const { type, source } = effType(prop);
  return type === "array" && source.items?.type === "object";
};

export function enumLabels(prop: JsonSchema): Record<string, string> {
  const raw = prop["x-enumLabels"];
  if (!raw) return {};
  if (Array.isArray(raw)) {
    const out: Record<string, string> = {};
    (prop.enum ?? []).forEach((v, i) => (out[String(v)] = raw[i] ?? String(v)));
    return out;
  }
  return raw;
}

export function parseJsonField(value: string): { ok: true; data: unknown } | { ok: false } {
  if (!value.trim()) return { ok: true, data: null };
  try {
    return { ok: true, data: JSON.parse(value) };
  } catch {
    return { ok: false };
  }
}

/**
 * Error de un campo en español, o `null` si el valor es válido. Reemplaza la validación nativa
 * (`required`/`min`/`max`/`step`), cuyo mensaje depende del idioma del navegador.
 *
 * `obligatorio` ya descuenta los campos nullables. Los booleanos, listas, objetos JSON y secretos se
 * validan por otro camino (o no tienen reglas locales).
 */
export function errorDeCampo(prop: JsonSchema, valor: unknown, obligatorio: boolean, nombre = ""): string | null {
  const { type, source } = effType(prop);
  if (type === "boolean" || type === "array" || type === "object" || isSecret(prop)) return null;
  const etiqueta = quoted(rotulo(nombre, prop));
  const vacio = valor === undefined || valor === null || (typeof valor === "string" && valor.trim() === "");
  if (vacio) return obligatorio ? mensajeObligatorio(etiqueta) : null;
  if (type !== "number" && type !== "integer") return null;
  const n = Number(valor);
  if (!Number.isFinite(n)) return mensajeNumero(etiqueta);
  if (type === "integer" && !Number.isInteger(n)) return mensajeEntero(etiqueta);
  return mensajeDeRango(etiqueta, n, source.minimum, source.maximum);
}

export function JsonSchemaForm({
  resourcePath,
  method = "PUT",
  extraBody,
  schema,
  initialValues,
  configuredSecrets,
  submitLabel = t("Save"),
  onSaved,
}: {
  resourcePath: string;
  method?: "PUT" | "POST";
  /** Campos adicionales del cuerpo (además de `values`). */
  extraBody?: Record<string, unknown>;
  schema: Record<string, unknown>;
  initialValues: Record<string, unknown>;
  configuredSecrets: string[];
  submitLabel?: string;
  onSaved?: () => void;
}) {
  const router = useRouter();
  const [values, setValues] = useState<Record<string, unknown>>(initialValues);
  const [error, setError] = useState<string | null>(null);
  // `code` del error del BFF: un 409 del plan (alta de una conexión, HU-BILL-19) sale con «Mejorar mi plan».
  const [codigo, setCodigo] = useState<string | undefined>();
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [success, setSuccess] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const root = schema as JsonSchema;
  const properties = root.properties ?? {};
  const required = new Set(root.required ?? []);

  function update(name: string, value: unknown) {
    setValues((prev) => ({ ...prev, [name]: value }));
    setSuccess(null);
    if (fieldErrors[name]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[name];
        return next;
      });
    }
  }

  function valueToText(name: string, prop: JsonSchema, tipo: string): string {
    const v = values[name];
    if (v === undefined || v === null) return "";
    if (tipo === "array" && !esListaDeObjetos(prop)) return Array.isArray(v) ? v.join("\n") : String(v);
    if (tipo === "object" || tipo === "array") return typeof v === "object" ? JSON.stringify(v, null, 2) : String(v);
    return String(v);
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setFieldErrors({});
    setSuccess(null);

    // Validación local (obligatorios, rangos, objetos JSON) antes de enviar.
    const locales: Record<string, string> = {};
    const enviados: Record<string, unknown> = { ...values };
    for (const [name, prop] of Object.entries(properties)) {
      const { type, nullable } = effType(prop);
      const errorLocal = errorDeCampo(prop, enviados[name], required.has(name) && !nullable, name);
      if (errorLocal) {
        locales[name] = errorLocal;
        continue;
      }
      const texto = enviados[name];
      if (typeof texto !== "string") continue;
      if (type === "object" || esListaDeObjetos(prop)) {
        const parsed = parseJsonField(texto);
        if (parsed.ok && (type === "object" || Array.isArray(parsed.data))) enviados[name] = parsed.data;
        else locales[name] = t("The JSON isn't valid.");
      } else if (type === "array") {
        // Se reparte al enviar y no al escribir: partirlo en cada tecla se comía el salto de línea.
        const lineas = texto.split("\n").map((s) => s.trim()).filter(Boolean);
        const numerica = ["integer", "number"].includes(effType(prop).source.items?.type ?? "");
        if (numerica && lineas.some((l) => !Number.isFinite(Number(l)))) locales[name] = t("Write one number per line.");
        else enviados[name] = numerica ? lineas.map(Number) : lineas;
      }
    }
    if (Object.keys(locales).length > 0) {
      setFieldErrors(locales);
      setLoading(false);
      toast.error(t("Check the highlighted fields before saving."));
      const primero = Object.keys(locales)[0];
      document.getElementById(`field-${primero}`)?.focus();
      return;
    }

    const res = await fetch(resourcePath, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...(extraBody ?? {}), values: enviados }),
    });
    const json = (await res.json().catch(() => ({}))) as {
      error?: { message?: string; fields?: Record<string, string> } | string;
      code?: string;
    };
    setLoading(false);
    if (!res.ok) {
      if (typeof json.error === "object" && json.error?.fields) {
        setFieldErrors(json.error.fields);
      }
      const msg = typeof json.error === "string" ? json.error : json.error?.message;
      setError(msg ?? t("Couldn't save the settings."));
      setCodigo(json.code);
      return;
    }
    setSuccess(t("Settings saved."));
    router.refresh();
    onSaved?.();
  }

  function renderControl(name: string, prop: JsonSchema): ReactNode {
    const { type, source, nullable } = effType(prop);
    const widget = prop["x-widget"] ?? "";
    const id = `field-${name}`;
    const labels = enumLabels(prop);
    const etiqueta = (v: unknown) => labels[String(v)] ?? String(v);

    if (type === "boolean") {
      // Un sí/no es un interruptor del kit, como en el resto de Configuración (CFG-07).
      return (
        <label htmlFor={id} className="flex items-center justify-between gap-4 text-sm text-headline">
          {rotulo(name, source)}
          <Switch id={id} checked={Boolean(values[name])} onCheckedChange={(v) => update(name, v)} />
        </label>
      );
    }

    if (source.enum) {
      return (
        <select
          id={id}
          name={name}
          required={required.has(name)}
          value={String(values[name] ?? "")}
          onChange={(e) => update(name, e.target.value)}
          className="h-10 w-full rounded-md border border-control-border bg-bg-deep px-3 text-sm text-headline"
        >
          {/* Sin valor, el select muestra esta opción (no la primera): lo que se ve es lo que se valida. */}
          {(!required.has(name) || !values[name]) && (
            <option value="">{required.has(name) ? t("Choose an option") : "—"}</option>
          )}
          {(source.enum ?? []).map((opt) => (
            <option key={String(opt)} value={String(opt)}>
              {etiqueta(opt)}
            </option>
          ))}
        </select>
      );
    }

    if (isSecret(prop)) {
      return (
        <InputPassword
          etiqueta={t("secret")}
          id={id}
          name={name}
          autoComplete="new-password"
          placeholder={configuredSecrets.includes(name) ? `•••••••• (${t("saved")})` : ""}
          value={String(values[name] ?? "")}
          onChange={(e) => update(name, e.target.value)}
        />
      );
    }

    // Arrays: una entrada por línea (listas de strings).
    if (type === "array" && widget !== "json" && !esListaDeObjetos(prop)) {
      return (
        <Textarea
          id={id}
          name={name}
          rows={4}
          placeholder={t("One per line")}
          value={valueToText(name, prop, "array")}
          onChange={(e) => update(name, e.target.value)}
        />
      );
    }

    // Objetos: JSON en textarea.
    if (type === "object" || widget === "json" || esListaDeObjetos(prop)) {
      return (
        <Textarea
          id={id}
          name={name}
          rows={esListaDeObjetos(prop) ? 8 : 4}
          className="font-mono text-xs"
          placeholder={type === "array" ? "[ ]" : "{ }"}
          value={valueToText(name, prop, "object")}
          onChange={(e) => update(name, e.target.value)}
        />
      );
    }

    if (type === "string" && (source.format === "textarea" || widget === "textarea")) {
      return (
        <Textarea
          id={id}
          name={name}
          required={required.has(name)}
          value={String(values[name] ?? "")}
          onChange={(e) => update(name, e.target.value)}
        />
      );
    }

    const isNumber = type === "number" || type === "integer";
    return (
      <Input
        id={id}
        name={name}
        type={isNumber ? "number" : "text"}
        step={type === "integer" ? "1" : isNumber ? "any" : undefined}
        min={source.minimum}
        max={source.maximum}
        required={required.has(name) && !nullable}
        value={String(values[name] ?? "")}
        onChange={(e) =>
          update(name, isNumber ? (e.target.value === "" ? "" : Number(e.target.value)) : e.target.value)
        }
      />
    );
  }

  // Agrupar por `x-group` respetando el orden de aparición.
  const grupos: { grupo: string | null; campos: [string, JsonSchema][] }[] = [];
  for (const [name, prop] of Object.entries(properties)) {
    const grupo = prop["x-group"] ?? null;
    const ultimo = grupos[grupos.length - 1];
    if (ultimo && ultimo.grupo === grupo) ultimo.campos.push([name, prop]);
    else grupos.push({ grupo, campos: [[name, prop]] });
  }

  function renderCampo(name: string, prop: JsonSchema): ReactNode {
    const esBool = effType(prop).type === "boolean";
    const id = `field-${name}`;
    if (esBool) {
      return (
        <div key={name} className="flex flex-col gap-1.5">
          {renderControl(name, prop)}
          {fieldErrors[name] ? (
            <FormFeedback error={fieldErrors[name]} className="text-xs" />
          ) : (
            prop.description && <p className="text-xs text-text-soft">{prop.description}</p>
          )}
        </div>
      );
    }
    return (
      <Field
        key={name}
        label={rotulo(name, prop)}
        htmlFor={id}
        help={prop.description}
        error={fieldErrors[name]}
        required={required.has(name)}
      >
        {renderControl(name, prop)}
      </Field>
    );
  }

  // noValidate: los errores salen en español junto a cada campo, no en la burbuja del navegador.
  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      {grupos.map(({ grupo, campos }, i) => (
        <fieldset key={`${grupo ?? "sin-grupo"}-${i}`} className="flex flex-col gap-4">
          {grupo && (
            <legend className="text-xs font-semibold uppercase tracking-[0.14em] text-link">
              {grupo}
            </legend>
          )}
          {campos.map(([name, prop]) => renderCampo(name, prop))}
        </fieldset>
      ))}

      <ResultadoConPlan error={error ?? undefined} code={codigo} success={success} />

      <div>
        <Button type="submit" variant="accent" disabled={loading}>
          {loading ? t("Saving…") : submitLabel}
        </Button>
      </div>
    </form>
  );
}
