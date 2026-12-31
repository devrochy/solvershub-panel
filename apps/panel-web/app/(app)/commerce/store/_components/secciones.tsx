"use client";

import { useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, Plus } from "lucide-react";

import type { ParteProps } from "@/app/(app)/commerce/store/_components/editor";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { cambiarCampo, leerCampo, mover, SECCIONES, type Bloque, type Campo, type Errores } from "@/lib/tienda";
import { esDeLaIA, tieneTextoDeLaIA, type TextosDeLaIA } from "@/lib/tienda-ia";
import { localized, t } from "@/lib/i18n";

export function Secciones({ config, cambiar, errores, textosIA, soloLectura }: ParteProps) {
  const { bloques } = config;
  // La identidad de cada sección mientras se edita: al moverla, el foco y lo abierto van con ella.
  const [ids, setIds] = useState(() => bloques.map((_, i) => i));
  if (ids.length !== bloques.length) setIds(bloques.map((_, i) => i));
  const [aviso, setAviso] = useState("");
  const poner = (i: number, b: Bloque) => cambiar({ ...config, bloques: bloques.map((x, j) => (j === i ? b : x)) });

  function llevar(desde: number, hasta: number) {
    setIds(mover(ids, desde, hasta));
    cambiar({ ...config, bloques: mover(bloques, desde, hasta) });
    setAviso(t("{nombre}, now in position {hasta} of {length}.", { nombre: SECCIONES[bloques[desde].tipo].nombre, hasta: hasta + 1, length: bloques.length }));
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle as="h2">{t("Page sections")}</CardTitle>
        <CardDescription>{t("They appear in this order, top to bottom.")}</CardDescription>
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
                  <span className="ml-2 text-text-soft">{visible ? leerCampo(b, b.tipo === "anuncio" || b.tipo === "pie" ? "texto" : "titulo") : t("Hidden||oculta")}</span>
                  {tieneTextoDeLaIA(textosIA, b, leerCampo) && <Badge variant="neutral" className="ml-2">{t("Suggested by AI")}</Badge>}
                </summary>
                <CamposDeSeccion bloque={b} id={`s${id}`} errores={suyos} textosIA={textosIA} soloLectura={soloLectura} alCambiar={(x) => poner(i, x)} />
              </Plegable>
              {!soloLectura && (
                <>
                  <Button type="button" size="icon" variant="ghost" aria-label={t("Move {nombre} up", { nombre })} aria-disabled={i === 0} className="aria-disabled:opacity-40" onClick={() => i > 0 && llevar(i, i - 1)}>
                    <ArrowUp className="h-4 w-4" aria-hidden />
                  </Button>
                  <Button type="button" size="icon" variant="ghost" aria-label={t("Move {nombre} down", { nombre })} aria-disabled={i === bloques.length - 1} className="aria-disabled:opacity-40" onClick={() => i < bloques.length - 1 && llevar(i, i + 1)}>
                    <ArrowDown className="h-4 w-4" aria-hidden />
                  </Button>
                  <span className="flex h-9 items-center"><Switch checked={visible} onCheckedChange={(v) => poner(i, { ...b, visible: v })} aria-label={t("Show {nombre}", { nombre })} /></span>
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

function CamposDeSeccion({ bloque, id, errores, textosIA, soloLectura, alCambiar }: { bloque: Bloque; id: string; errores: Errores; textosIA: TextosDeLaIA; soloLectura: boolean; alCambiar: (b: Bloque) => void }) {
  return (
    <div className="grid gap-4 py-3 sm:grid-cols-2">
      {SECCIONES[bloque.tipo].campos.map((c) => (
        <CampoDeTexto key={c.clave} campo={c} id={`${id}-${c.clave.replace(".", "-")}`} valor={leerCampo(bloque, c.clave)} deLaIA={!c.opciones && esDeLaIA(textosIA, `${bloque.tipo}.${c.clave}`, leerCampo(bloque, c.clave))} error={errores[c.clave]} alCambiar={(v) => alCambiar(cambiarCampo(bloque, c.clave, v))} />
      ))}
      {bloque.tipo === "preguntas" && <Preguntas bloque={bloque} id={id} errores={errores} soloLectura={soloLectura} alCambiar={alCambiar} />}
      {bloque.tipo === "destacados" && <p className="text-sm text-text-soft sm:col-span-2">{bloque.producto_ids.length === 1 ? t("Shows 1 product. For now they can't be changed here.") : t("Shows {length} products. For now they can't be changed here.", { length: bloque.producto_ids.length })}</p>}
    </div>
  );
}

function CampoDeTexto({ campo, id, valor, deLaIA, error, alCambiar }: { campo: Campo; id: string; valor: string; deLaIA?: boolean; error?: string; alCambiar: (v: string) => void }) {
  const comun = { id, value: valor, onChange: (e: { target: { value: string } }) => alCambiar(e.target.value) };
  return (
    <Field label={campo.nombre} htmlFor={id} help={deLaIA ? [t("Suggested by AI."), campo.ayuda].filter(Boolean).join(" ") : campo.ayuda} error={error} required={campo.obligatorio} className={campo.forma === "largo" ? "sm:col-span-2" : undefined}>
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

const PREGUNTA: Campo = localized(() => ({ clave: "pregunta", nombre: t("Question"), max: 160, obligatorio: true }));
const RESPUESTA: Campo = localized(() => ({ clave: "respuesta", nombre: t("Reply"), max: 1000, forma: "largo", obligatorio: true }));

function Preguntas({ bloque, id, errores, soloLectura, alCambiar }: { bloque: Extract<Bloque, { tipo: "preguntas" }>; id: string; errores: Errores; soloLectura: boolean; alCambiar: (b: Bloque) => void }) {
  const { preguntas } = bloque;
  const poner = (lista: typeof preguntas) => alCambiar({ ...bloque, preguntas: lista });
  return (
    <div className="flex flex-col gap-4 sm:col-span-2">
      {preguntas.map((p, i) => (
        <fieldset key={i} className="flex flex-col gap-3 border-t border-border-soft pt-3">
          <legend className="sr-only">{t("Question {i}", { i: i + 1 })}</legend>
          {([PREGUNTA, RESPUESTA] as const).map((c) => {
            const clave = c.clave as "pregunta" | "respuesta";
            return <CampoDeTexto key={clave} campo={c} id={`${id}-p${i}-${clave}`} valor={p[clave]} error={errores[`preguntas.${i}.${clave}`]} alCambiar={(v) => poner(preguntas.map((x, j) => (j === i ? { ...x, [clave]: v } : x)))} />;
          })}
          {!soloLectura && preguntas.length > 1 && (
            <Button type="button" size="sm" variant="ghost" className="self-start" onClick={() => poner(preguntas.filter((_, j) => j !== i))}>{t("Remove this question")}</Button>
          )}
        </fieldset>
      ))}
      {!soloLectura && preguntas.length < 20 && (
        <Button type="button" size="sm" variant="outline" className="self-start" onClick={() => poner([...preguntas, { pregunta: "", respuesta: "" }])}>
          <Plus className="h-4 w-4" aria-hidden /> {t("Add question")}
        </Button>
      )}
    </div>
  );
}
