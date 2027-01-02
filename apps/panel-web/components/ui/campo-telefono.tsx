"use client";

import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SelectConIcono, type Opcion } from "@/components/ui/select-con-icono";
import { PAISES, PAIS_POR_DEFECTO } from "@/lib/paises";
import { localizedList, t } from "@/lib/i18n";

const OPCIONES: Opcion[] = localizedList(() => PAISES.map((p) => ({
  value: p.codigo,
  label: `${p.nombre} (${p.indicativo})`,
  icono: <span aria-hidden>{p.bandera}</span>,
})));

/**
 * Teléfono con indicativo (bandera) y número, en una sola fila. El valor que entrega es el
 * teléfono completo con indicativo (p. ej. «+57 300 123 4567»).
 */
export function CampoTelefono({
  indicativo,
  numero,
  onIndicativo,
  onNumero,
  id = "telefono",
  label = t("Phone"),
  help = t("With country code, for example +57."),
  placeholder = "300 123 4567",
  error,
  required = false,
  onBlur,
}: {
  indicativo: string;
  numero: string;
  onIndicativo: (codigo: string) => void;
  onNumero: (numero: string) => void;
  id?: string;
  label?: string;
  help?: string;
  placeholder?: string;
  error?: string;
  required?: boolean;
  onBlur?: () => void;
}) {
  const pais = PAISES.find((p) => p.codigo === indicativo) ?? PAISES[0];

  return (
    <Field label={label} htmlFor={`${id}-numero`} help={help} error={error} required={required}>
      <div className="grid grid-cols-[9.5rem_1fr] gap-2">
        <SelectConIcono
          id={`${id}-indicativo`}
          label={t("Country code")}
          value={pais.codigo}
          onChange={onIndicativo}
          options={OPCIONES}
        />
        <Input
          id={`${id}-numero`}
          inputMode="tel"
          autoComplete="tel"
          placeholder={placeholder}
          value={numero}
          onBlur={onBlur}
          onChange={(e) => onNumero(e.target.value.replace(/[^\d\s]/g, ""))}
        />
      </div>
    </Field>
  );
}

export { PAIS_POR_DEFECTO };
