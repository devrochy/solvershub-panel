"use client";

import type { ReactNode } from "react";

import type { ParteProps } from "@/app/(app)/comercio/tienda/_components/editor";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { ENTREGAS, POLITICAS, type Config, type Entrega } from "@/lib/tienda";

export function Ajustes({ config, cambiar, errores, chatSinAbrir, direccion }: ParteProps & {
  /** El asistente está publicado y encendido, pero el chat web del negocio no responde. */
  chatSinAbrir: boolean;
  direccion: ReactNode;
}) {
  const asistente = config.asistente ?? { activo: false };
  // Sin configurar se ofrecen las dos, y siempre queda al menos una.
  const entregas = config.compra?.entregas ?? ENTREGAS.map((e) => e.clave);
  const ponerAsistente = (a: Partial<NonNullable<Config["asistente"]>>) => cambiar({ ...config, asistente: { ...asistente, ...a } });
  const ponerEntrega = (clave: Entrega, si: boolean) =>
    cambiar({ ...config, compra: { ...config.compra, entregas: ENTREGAS.map((e) => e.clave).filter((e) => (e === clave ? si : entregas.includes(e))) } });

  return (
    <>
      {direccion}
      <Card>
        <CardHeader>
          <CardTitle as="h2">Entregas</CardTitle>
          <CardDescription>Lo que el comprador puede elegir al hacer su pedido. Deja al menos una.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {ENTREGAS.map(({ clave, nombre }) => (
            <Interruptor key={clave} id={`t-${clave}`} nombre={nombre} activo={entregas.includes(clave)} fijo={entregas.length === 1 && entregas[0] === clave} alCambiar={(v) => ponerEntrega(clave, v)} />
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle as="h2">Políticas</CardTitle>
          <CardDescription>El comprador las lee antes de pedir.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {POLITICAS.map(({ clave, nombre, ayuda }) => (
            <Field key={clave} label={nombre} htmlFor={`t-${clave}`} help={ayuda} error={errores[`politicas.${clave}`]}>
              <Textarea id={`t-${clave}`} maxLength={5000} value={config.politicas?.[clave] ?? ""} onChange={(e) => cambiar({ ...config, politicas: { ...config.politicas, [clave]: e.target.value } })} />
            </Field>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle as="h2">Asistente</CardTitle>
          <CardDescription>Un botón en la tienda que abre el chat con tu agente.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <Interruptor id="t-asistente" nombre="Mostrar el botón" activo={asistente.activo} alCambiar={(activo) => ponerAsistente({ activo })} />
          {chatSinAbrir && <p className="text-sm text-status-warning-fg">El botón no se ve todavía. Revisa en Conexiones que el chat web esté encendido.</p>}
          {asistente.activo && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Texto del botón" htmlFor="t-etiqueta" error={errores["asistente.etiqueta"]}>
                <Input id="t-etiqueta" maxLength={30} value={asistente.etiqueta ?? ""} onChange={(e) => ponerAsistente({ etiqueta: e.target.value })} />
              </Field>
              <Field label="Color del botón" htmlFor="t-color-asistente" help="Vacío usa el color de tus botones." error={errores["asistente.color"]}>
                <Input id="t-color-asistente" maxLength={7} placeholder="#1f3a8a" spellCheck={false} value={asistente.color ?? ""} onChange={(e) => ponerAsistente({ color: e.target.value })} />
              </Field>
            </div>
          )}
        </CardContent>
      </Card>
    </>
  );
}

function Interruptor({ id, nombre, activo, fijo, alCambiar }: { id: string; nombre: string; activo: boolean; fijo?: boolean; alCambiar: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <label htmlFor={id} className="text-sm text-headline">{nombre}</label>
      <Switch id={id} checked={activo} disabled={fijo} onCheckedChange={alCambiar} />
    </div>
  );
}
