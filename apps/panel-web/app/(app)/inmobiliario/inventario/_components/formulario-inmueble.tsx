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

const NUMEROS = [
  ["precio_venta", "Precio de venta"],
  ["canon_mensual", "Canon mensual"],
  ["valor_administracion", "Administración"],
  ["habitaciones", "Habitaciones"],
  ["banos", "Baños"],
  ["area_construida_m2", "Área construida (m²)"],
  ["area_privada_m2", "Área privada (m²)"],
  ["area_lote_m2", "Área del lote (m²)"],
  ["estrato", "Estrato"],
  ["parqueaderos", "Parqueaderos"],
  ["piso", "Piso"],
  ["antiguedad_anios", "Antigüedad (años)"],
] as const;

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
      setEstado({ error: mensajeDeError(json, "No se pudo guardar el inmueble.") });
      return;
    }
    if (!inmueble && json?.id) {
      router.push(`/inmobiliario/inventario/${json.id}`);
      return;
    }
    setEstado({ ok: "Cambios guardados." });
    router.refresh();
  }

  const v = (k: Numero) => (inmueble?.[k] as string | number | null | undefined) ?? "";

  return (
    <form onSubmit={guardar} className="flex flex-col gap-5" aria-label="Datos del inmueble">
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Código" htmlFor="codigo" required help={inmueble ? "No se cambia: es la clave de la importación." : undefined}>
          <Input id="codigo" name="codigo" defaultValue={inmueble?.codigo} required disabled={Boolean(inmueble)} maxLength={40} />
        </Field>
        <Field label="Operación" htmlFor="operacion" required>
          <Select id="operacion" name="operacion" defaultValue={inmueble?.operacion ?? "arriendo"} required>
            {Object.entries(OPERACIONES).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Tipo" htmlFor="tipo" required>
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
        <Field label="Título del aviso" htmlFor="titulo">
          <Input id="titulo" name="titulo" defaultValue={inmueble?.titulo ?? ""} />
        </Field>
        <Field label="Asesor" htmlFor="asesor_admin_id">
          <Select id="asesor_admin_id" name="asesor_admin_id" defaultValue={inmueble?.asesor_admin_id ?? ""}>
            <option value="">Sin asignar</option>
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
        <Field label="Barrio" htmlFor="barrio_texto">
          <Input id="barrio_texto" name="barrio_texto" defaultValue={inmueble?.barrio_texto ?? ""} />
        </Field>
        <Field label="Ciudad" htmlFor="ciudad">
          <Input id="ciudad" name="ciudad" defaultValue={inmueble?.ciudad ?? ""} />
        </Field>
        <Field label="Dirección exacta" htmlFor="direccion" help="Reservada: el cliente no la ve antes de agendar.">
          <Input id="direccion" name="direccion" defaultValue={inmueble?.direccion ?? ""} />
        </Field>
      </div>

      <Field label="Descripción" htmlFor="descripcion">
        <Textarea id="descripcion" name="descripcion" defaultValue={inmueble?.descripcion ?? ""} />
      </Field>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-medium text-headline">Comodidades</legend>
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
          {estado.cargando ? "Guardando…" : inmueble ? "Guardar cambios" : "Crear inmueble"}
        </Button>
      </div>
    </form>
  );
}
