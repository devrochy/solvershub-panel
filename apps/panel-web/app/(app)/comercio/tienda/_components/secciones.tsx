"use client";

import { useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, Plus } from "lucide-react";

import type { ParteProps } from "@/app/(app)/comercio/tienda/_components/editor";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { cambiarCampo, leerCampo, mover, SECCIONES, type Bloque, type Campo, type Errores } from "@/lib/tienda";

export function Secciones({ config, cambiar, errores, soloLectura }: ParteProps) {
  const { bloques } = config;
  // La identidad de cada sección mientras se edita: al moverla, el foco y lo abierto van con ella.
  const [ids, setIds] = useState(() => bloques.map((_, i) => i));
  if (ids.length !== bloques.length) setIds(bloques.map((_, i) => i));
  const [aviso, setAviso] = useState("");
  const poner = (i: number, b: Bloque) => cambiar({ ...config, bloques: bloques.map((x, j) => (j === i ? b : x)) });

  function llevar(desde: number, hasta: number) {
    setIds(mover(ids, desde, hasta));
    cambiar({ ...config, bloques: mover(bloques, desde, hasta) });
    setAviso(`${SECCIONES[bloques[desde].tipo].nombre}, ahora en el lugar ${hasta + 1} de ${bloques.length}.`);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle as="h2">Secciones de la página</CardTitle>
        <CardDescription>Se ven en este orden, de arriba abajo.</CardDescription>
      </CardHeader>
      <p aria-live="polite" className="sr-only">{aviso}</p>
      <ol className="flex flex-col">
        {bloques.map((b, i) => {
          const { nombre } = SECCIONES[b.tipo];
          const id = ids[i] ?? i;
          const suyos = Object.fromEntries(Object.entries(errores).flatMap(([k, v]) => (k.startsWith(`bloques.${i}.`) ? [[k.slice(`bloques.${i}.`.length), v]] : [])));
          const visible = b.visible !== false;
          return (
            <li key={id} className="flex items-start gap-3 border-t border-border-soft px-5 py-3">
              <Plegable conErrores={Object.keys(suyos).length > 0}>
                <summary className="cursor-pointer rounded-sm py-1.5 text-sm focus-visible:outline-2">
                  <span className="font-medium text-headline">{nombre}</span>
                  <span className="ml-2 text-text-soft">{visible ? leerCampo(b, b.tipo === "anuncio" || b.tipo === "pie" ? "texto" : "titulo") : "Oculta"}</span>
                </summary>
                <CamposDeSeccion bloque={b} id={`s${id}`} errores={suyos} soloLectura={soloLectura} alCambiar={(x) => poner(i, x)} />
              </Plegable>
              {!soloLectura && (
                <>
                  <Button type="button" size="icon" variant="ghost" aria-label={`Subir ${nombre}`} aria-disabled={i === 0} className="aria-disabled:opacity-40" onClick={() => i > 0 && llevar(i, i - 1)}>
                    <ArrowUp className="h-4 w-4" aria-hidden />
                  </Button>
                  <Button type="button" size="icon" variant="ghost" aria-label={`Bajar ${nombre}`} aria-disabled={i === bloques.length - 1} className="aria-disabled:opacity-40" onClick={() => i < bloques.length - 1 && llevar(i, i + 1)}>
                    <ArrowDown className="h-4 w-4" aria-hidden />
                  </Button>
                  <span className="flex h-9 items-center"><Switch checked={visible} onCheckedChange={(v) => poner(i, { ...b, visible: v })} aria-label={`Mostrar ${nombre}`} /></span>
                </>
              )}
            </li>
          );
        })}
      </ol>
    </Card>
  );
}

/** Se abre sola si algo de adentro hay que corregirlo, y sigue abierta después de corregirlo. */
function Plegable({ conErrores, children }: { conErrores: boolean; children: ReactNode }) {
  const [abierto, setAbierto] = useState(false);
  if (conErrores && !abierto) setAbierto(true);
  return <details className="min-w-0 flex-1" open={abierto} onToggle={(e) => setAbierto(e.currentTarget.open)}>{children}</details>;
}

function CamposDeSeccion({ bloque, id, errores, soloLectura, alCambiar }: { bloque: Bloque; id: string; errores: Errores; soloLectura: boolean; alCambiar: (b: Bloque) => void }) {
  return (
    <div className="grid gap-4 py-3 sm:grid-cols-2">
      {SECCIONES[bloque.tipo].campos.map((c) => (
        <CampoDeTexto key={c.clave} campo={c} id={`${id}-${c.clave.replace(".", "-")}`} valor={leerCampo(bloque, c.clave)} error={errores[c.clave]} alCambiar={(v) => alCambiar(cambiarCampo(bloque, c.clave, v))} />
      ))}
      {bloque.tipo === "preguntas" && <Preguntas bloque={bloque} id={id} errores={errores} soloLectura={soloLectura} alCambiar={alCambiar} />}
      {bloque.tipo === "destacados" && <p className="text-sm text-text-soft sm:col-span-2">Muestra {bloque.producto_ids.length === 1 ? "1 producto" : `${bloque.producto_ids.length} productos`}. Por ahora no se cambian desde aquí.</p>}
    </div>
  );
}

function CampoDeTexto({ campo, id, valor, error, alCambiar }: { campo: Campo; id: string; valor: string; error?: string; alCambiar: (v: string) => void }) {
  const comun = { id, value: valor, onChange: (e: { target: { value: string } }) => alCambiar(e.target.value) };
  return (
    <Field label={campo.nombre} htmlFor={id} help={campo.ayuda} error={error} required={campo.obligatorio} className={campo.forma === "largo" ? "sm:col-span-2" : undefined}>
      {campo.opciones ? (
        <Select {...comun} value={valor || campo.opciones[0].value}>
          {campo.opciones.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </Select>
      ) : campo.forma === "largo" ? (
        <Textarea {...comun} maxLength={campo.max} />
      ) : (
        <Input {...comun} maxLength={campo.max} />
      )}
    </Field>
  );
}

const PREGUNTA: Campo = { clave: "pregunta", nombre: "Pregunta", max: 160, obligatorio: true };
const RESPUESTA: Campo = { clave: "respuesta", nombre: "Respuesta", max: 1000, forma: "largo", obligatorio: true };

function Preguntas({ bloque, id, errores, soloLectura, alCambiar }: { bloque: Extract<Bloque, { tipo: "preguntas" }>; id: string; errores: Errores; soloLectura: boolean; alCambiar: (b: Bloque) => void }) {
  const { preguntas } = bloque;
  const poner = (lista: typeof preguntas) => alCambiar({ ...bloque, preguntas: lista });
  return (
    <div className="flex flex-col gap-4 sm:col-span-2">
      {preguntas.map((p, i) => (
        <fieldset key={i} className="flex flex-col gap-3 border-t border-border-soft pt-3">
          <legend className="sr-only">Pregunta {i + 1}</legend>
          {([PREGUNTA, RESPUESTA] as const).map((c) => {
            const clave = c.clave as "pregunta" | "respuesta";
            return <CampoDeTexto key={clave} campo={c} id={`${id}-p${i}-${clave}`} valor={p[clave]} error={errores[`preguntas.${i}.${clave}`]} alCambiar={(v) => poner(preguntas.map((x, j) => (j === i ? { ...x, [clave]: v } : x)))} />;
          })}
          {!soloLectura && preguntas.length > 1 && (
            <Button type="button" size="sm" variant="ghost" className="self-start" onClick={() => poner(preguntas.filter((_, j) => j !== i))}>Quitar esta pregunta</Button>
          )}
        </fieldset>
      ))}
      {!soloLectura && preguntas.length < 20 && (
        <Button type="button" size="sm" variant="outline" className="self-start" onClick={() => poner([...preguntas, { pregunta: "", respuesta: "" }])}>
          <Plus className="h-4 w-4" aria-hidden /> Agregar pregunta
        </Button>
      )}
    </div>
  );
}
