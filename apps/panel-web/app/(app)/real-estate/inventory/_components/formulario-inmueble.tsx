"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { FormFeedback } from "@/components/ui/form-feedback";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { BFF, OPERACIONES, etiqueta, mensajeDeError, type InmuebleDetalle, type OpcionesInventario } from "@/lib/inmobiliario";
import { localizedList, t as i18nT } from "@/lib/i18n";

const NUMEROS = localizedList(() => [
  ["precio_venta", i18nT("Sale price")],
  ["canon_mensual", i18nT("Monthly rent")],
  ["valor_administracion", i18nT("HOA fee")],
  ["habitaciones", i18nT("Bedrooms")],
  ["banos", i18nT("Bathrooms")],
  ["area_construida_m2", i18nT("Built area (m²)")],
  ["area_privada_m2", i18nT("Private area (m²)")],
  ["area_lote_m2", i18nT("Lot area (m²)")],
  ["estrato", i18nT("Stratum")],
  ["parqueaderos", i18nT("Parking spaces")],
  ["piso", i18nT("Floor")],
  ["antiguedad_anios", i18nT("Age (years)")],
] as const);

type Numero = (typeof NUMEROS)[number][0];

/** Alta y edición de un inmueble (HU-INMO-11). Sin `inmueble` es un alta: al guardar abre la ficha para poner el pin y las fotos. */
export function FormularioInmueble({
  opciones,
  inmueble,
}: {
  opciones: OpcionesInventario;
  inmueble?: InmuebleDetalle;
}) {
  const router = useRouter();
  const [estado, setEstado] = useState<{ cargando?: boolean; error?: string; ok?: string }>({});
  const [caracteristicas, setCaracteristicas] = useState<string[]>(inmueble?.caracteristicas ?? []);

  async function guardar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const datos = new FormData(e.currentTarget);
    const texto = (k: string) => String(datos.get(k) ?? "").trim();
    const cuerpo: Record<string, unknown> = {
      operacion: texto("operacion"),
      tipo: texto("tipo"),
      titulo: texto("titulo") || null,
      descripcion: texto("descripcion") || null,
      direccion: texto("direccion") || null,
      barrio_texto: texto("barrio_texto") || null,
      ciudad: texto("ciudad") || null,
      asesor_admin_id: texto("asesor_admin_id") || null,
      caracteristicas,
    };
    if (!inmueble) cuerpo.codigo = texto("codigo");
    for (const [k] of NUMEROS) cuerpo[k] = texto(k) === "" ? null : texto(k).replace(",", ".");
    setEstado({ cargando: true });
    const res = await fetch(inmueble ? `${BFF}/inmuebles/${inmueble.id}` : `${BFF}/inmuebles`, {
      method: inmueble ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(cuerpo),
    });
    const json = (await res.json().catch(() => null)) as { id?: string } | null;
    if (!res.ok) {
      setEstado({ error: mensajeDeError(json, i18nT("Couldn't save the property.")) });
      return;
    }
    if (!inmueble && json?.id) {
      router.push(`/real-estate/inventory/${json.id}`);
      return;
    }
    setEstado({ ok: i18nT("Changes saved.") });
    router.refresh();
  }

  const v = (k: Numero) => (inmueble?.[k] as string | number | null | undefined) ?? "";

  return (
    <form onSubmit={guardar} className="flex flex-col gap-5" aria-label={i18nT("Property details")}>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label={i18nT("Code")} htmlFor="codigo" required help={inmueble ? i18nT("It doesn't change: it's the import key.") : undefined}>
          <Input id="codigo" name="codigo" defaultValue={inmueble?.codigo} required disabled={Boolean(inmueble)} maxLength={40} />
        </Field>
        <Field label={i18nT("Operations")} htmlFor="operacion" required>
          <Select id="operacion" name="operacion" defaultValue={inmueble?.operacion ?? "arriendo"} required>
            {Object.entries(OPERACIONES).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={i18nT("Type")} htmlFor="tipo" required>
          <Select id="tipo" name="tipo" defaultValue={inmueble?.tipo ?? opciones.tipos[0]} required>
            {opciones.tipos.map((t) => (
              <option key={t} value={t}>
                {etiqueta(t)}
              </option>
            ))}
          </Select>
        </Field>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={i18nT("Listing title")} htmlFor="titulo">
          <Input id="titulo" name="titulo" defaultValue={inmueble?.titulo ?? ""} />
        </Field>
        <Field label={i18nT("Advisor")} htmlFor="asesor_admin_id">
          <Select id="asesor_admin_id" name="asesor_admin_id" defaultValue={inmueble?.asesor_admin_id ?? ""}>
            <option value="">{i18nT("Unassigned")}</option>
            {opciones.asesores
              .filter((a) => a.activo)
              .map((a) => (
                <option key={a.id} value={a.admin_id}>
                  {a.nombre}
                </option>
              ))}
          </Select>
        </Field>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {NUMEROS.map(([k, label]) => (
          <Field key={k} label={label} htmlFor={k}>
            <Input id={k} name={k} inputMode="decimal" defaultValue={String(v(k))} />
          </Field>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Field label={i18nT("Neighborhood")} htmlFor="barrio_texto">
          <Input id="barrio_texto" name="barrio_texto" defaultValue={inmueble?.barrio_texto ?? ""} />
        </Field>
        <Field label={i18nT("City")} htmlFor="ciudad">
          <Input id="ciudad" name="ciudad" defaultValue={inmueble?.ciudad ?? ""} />
        </Field>
        <Field label={i18nT("Exact address")} htmlFor="direccion" help={i18nT("Private: the customer doesn't see it before booking.")}>
          <Input id="direccion" name="direccion" defaultValue={inmueble?.direccion ?? ""} />
        </Field>
      </div>

      <Field label={i18nT("Description")} htmlFor="descripcion">
        <Textarea id="descripcion" name="descripcion" defaultValue={inmueble?.descripcion ?? ""} />
      </Field>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-medium text-headline">{i18nT("Amenities")}</legend>
        <div className="flex flex-wrap gap-x-5 gap-y-2">
          {opciones.caracteristicas.map((c) => (
            <label key={c} className="flex items-center gap-2 text-sm text-body">
              <input
                type="checkbox"
                checked={caracteristicas.includes(c)}
                onChange={(e) => setCaracteristicas((a) => (e.target.checked ? [...a, c] : a.filter((x) => x !== c)))}
              />
              {etiqueta(c)}
            </label>
          ))}
        </div>
      </fieldset>

      <FormFeedback error={estado.error} success={estado.ok} />
      <div>
        <Button type="submit" disabled={estado.cargando}>
          {estado.cargando ? i18nT("Saving…") : inmueble ? i18nT("Save changes") : i18nT("Create property")}
        </Button>
      </div>
    </form>
  );
}
