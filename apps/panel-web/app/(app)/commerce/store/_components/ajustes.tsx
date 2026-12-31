"use client";

import type { ReactNode } from "react";

import type { ParteProps } from "@/app/(app)/commerce/store/_components/editor";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { ENTREGAS, POLITICAS, type Config, type Entrega } from "@/lib/tienda";
import { esDeLaIA } from "@/lib/tienda-ia";
import { t } from "@/lib/i18n";

export function Ajustes({ config, cambiar, errores, textosIA, chatSinAbrir, direccion }: ParteProps & {
  /** El asistente está publicado y encendido, pero el chat web del negocio no responde. */
  chatSinAbrir: boolean;
  direccion: ReactNode;
}) {
  const asistente = config.asistente ?? { activo: false };
  // Sin configurar se ofrecen las dos, y siempre queda al menos una.
  const entregas = config.compra?.entregas ?? ENTREGAS.map((e) => e.clave);
  const ponerAsistente = (a: Partial<NonNullable<Config["asistente"]>>) => cambiar({ ...config, asistente: { ...asistente, ...a } });
  const ponerBuscadores = (b: Partial<NonNullable<Config["buscadores"]>>) => cambiar({ ...config, buscadores: { ...config.buscadores, ...b } });
  const ponerEntrega = (clave: Entrega, si: boolean) =>
    cambiar({ ...config, compra: { ...config.compra, entregas: ENTREGAS.map((e) => e.clave).filter((e) => (e === clave ? si : entregas.includes(e))) } });

  return (
    <>
      {direccion}
      <Card>
        <CardHeader>
          <CardTitle as="h2">{t("Deliveries")}</CardTitle>
          <CardDescription>{t("What the buyer can choose when placing their order. Leave at least one.")}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {ENTREGAS.map(({ clave, nombre }) => (
            <Interruptor key={clave} id={`t-${clave}`} nombre={nombre} activo={entregas.includes(clave)} fijo={entregas.length === 1 && entregas[0] === clave} alCambiar={(v) => ponerEntrega(clave, v)} />
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle as="h2">{t("Policies")}</CardTitle>
          <CardDescription>{t("The buyer reads them before ordering.")}</CardDescription>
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
          <CardTitle as="h2">{t("Search engines")}</CardTitle>
          <CardDescription>{t("How your store appears in Google and when you share its link. Empty uses your name and slogan.")}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {([["titulo", t("Title"), 60], ["descripcion", t("Description"), 160]] as const).map(([clave, nombre, max]) => (
            <Field key={clave} label={nombre} htmlFor={`t-buscadores-${clave}`} help={esDeLaIA(textosIA, `buscadores.${clave}`, config.buscadores?.[clave]) ? t("Suggested by AI.") : undefined} error={errores[`buscadores.${clave}`]}>
              <Input id={`t-buscadores-${clave}`} maxLength={max} value={config.buscadores?.[clave] ?? ""} onChange={(e) => ponerBuscadores({ [clave]: e.target.value })} />
            </Field>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle as="h2">{t("Assistant")}</CardTitle>
          <CardDescription>{t("A button in the store that opens the chat with your agent.")}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <Interruptor id="t-asistente" nombre={t("Show button")} activo={asistente.activo} alCambiar={(activo) => ponerAsistente({ activo })} />
          {chatSinAbrir && <p className="text-sm text-status-warning-fg">{t("The button isn't visible yet. Check in Connections that the web chat is on.")}</p>}
          {asistente.activo && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t("Button text")} htmlFor="t-etiqueta" error={errores["asistente.etiqueta"]}>
                <Input id="t-etiqueta" maxLength={30} value={asistente.etiqueta ?? ""} onChange={(e) => ponerAsistente({ etiqueta: e.target.value })} />
              </Field>
              <Field label={t("Button color")} htmlFor="t-color-asistente" help={t("Empty uses your buttons' color.")} error={errores["asistente.color"]}>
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
