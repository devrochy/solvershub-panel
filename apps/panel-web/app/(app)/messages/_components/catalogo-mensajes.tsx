"use client";

import { useState } from "react";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Tabs } from "@/components/ui/tabs";
import type { CatalogoDeMensajes, MensajeDelCatalogo } from "@/lib/api/types";
import { ZONA_POR_DEFECTO } from "@/lib/fechas";
import { formatDateTime } from "@/lib/format";
import {
  canalesLabel,
  contarPorTipo,
  detalleDeEstado,
  enlaceAlEditor,
  estadoDeMensaje,
  filtrarPorTipo,
  motivoOmitido,
  nombreDeMensaje,
  tipoAyuda,
  tipoLabel,
  tiposVisibles,
  variableEnPalabras,
} from "@/lib/mensajes";
import { joinList, t as texto } from "@/lib/i18n";

const MAX_VARIABLES_VISIBLES = 3;

function Variables({ variables }: { variables: string[] }) {
  if (variables.length === 0) return <span className="text-text-soft">—</span>;
  const visibles = variables.slice(0, MAX_VARIABLES_VISIBLES);
  const resto = variables.length - visibles.length;
  return (
    <span className="flex flex-wrap items-center gap-1">
      {visibles.map((v) => (
        <span key={v} className="rounded-sm bg-hover px-1.5 py-0.5 text-xs text-body">
          {variableEnPalabras(v)}
        </span>
      ))}
      {resto > 0 && <span className="text-xs text-text-soft">+{resto}</span>}
    </span>
  );
}

function columnas(timeZone: string): Column<MensajeDelCatalogo>[] {
  return [
  {
    key: "mensaje",
    header: texto("Message"),
    cell: (m) => {
      const href = enlaceAlEditor(m.fuente);
      const nombre = nombreDeMensaje(m);
      return (
        <span className="flex max-w-md flex-col gap-0.5">
          {href ? (
            <Link href={href} className="font-medium text-link underline-offset-4 hover:underline">
              {nombre}
            </Link>
          ) : (
            <span className="font-medium text-headline">{nombre}</span>
          )}
          {m.resumen && <span className="truncate text-xs text-text-soft">{m.resumen}</span>}
        </span>
      );
    },
  },
  { key: "tipo", header: texto("Type"), cell: (m) => tipoLabel(m.tipo) },
  {
    key: "estado",
    header: texto("Status"),
    cell: (m) => {
      const { etiqueta, tono } = estadoDeMensaje(m);
      const detalle = detalleDeEstado(m);
      return (
        <span className="flex flex-col items-start gap-0.5">
          {tono === "neutral" ? <Badge>{etiqueta}</Badge> : <Badge variant={tono}>{etiqueta}</Badge>}
          {detalle && <span className="text-xs text-text-soft">{detalle}</span>}
        </span>
      );
    },
  },
  { key: "canales", header: texto("Channels"), cell: (m) => canalesLabel(m.canales_soportados) },
  { key: "variables", header: texto("What completes it"), cell: (m) => <Variables variables={m.variables} /> },
  {
    key: "actualizado",
    header: texto("Updated"),
    info: texto("For WhatsApp templates it's the last sync with Meta: the status may have changed since then."),
    cell: (m) => (m.actualizado_en ? formatDateTime(m.actualizado_en, timeZone) : "—"),
  },
  ];
}

/** Lista unificada de mensajes con filtro por tipo. Solo lectura: cada fila enlaza a su editor. */
export function CatalogoMensajes({
  catalogo,
  timezone = ZONA_POR_DEFECTO,
}: {
  catalogo: CatalogoDeMensajes;
  timezone?: string;
}) {
  const [tipo, setTipo] = useState("todos");
  const cuentas = contarPorTipo(catalogo.mensajes);
  const pestanas = [
    { id: "todos", label: texto("All ({length})", { length: catalogo.mensajes.length }) },
    // AGT-15: un filtro sin mensajes no se muestra.
    ...tiposVisibles(catalogo.mensajes, catalogo.omitidas)
      .filter((t) => (cuentas[t] ?? 0) > 0)
      .map((t) => ({ id: t, label: `${tipoLabel(t)} (${cuentas[t]})` })),
  ];
  const filas = filtrarPorTipo(catalogo.mensajes, tipo);

  return (
    <div className="flex flex-col gap-4">
      {catalogo.omitidas.length > 0 && (
        <Card>
          <CardContent className="flex flex-col gap-1 pt-5 text-sm text-body">
            <p className="font-medium text-headline">{texto("Some messages aren't shown")}</p>
            <ul className="list-disc pl-5">
              {catalogo.omitidas.map((o) => (
                <li key={o.tipo}>{motivoOmitido(o)}</li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
      {catalogo.truncado.length > 0 && (
        <p role="status" className="rounded-md bg-status-warning-bg p-3 text-sm text-status-warning-fg">
          {texto("The {truncado} list is very long and is shown trimmed.", { truncado: joinList(catalogo.truncado.map(tipoLabel)).toLowerCase() })}
        </p>
      )}
      <Tabs items={pestanas} value={tipo} onValueChange={setTipo} />
      {tipo !== "todos" && <p className="text-sm text-text-soft">{tipoAyuda(tipo)}</p>}
      <DataTable
        columns={columnas(timezone)}
        rows={filas}
        getRowKey={(m) => m.id}
        caption={texto("Business messages")}
        emptyTitle={texto("No messages of this type yet")}
        emptyDescription={texto("When you create one in its editor, it will appear here.")}
      />
    </div>
  );
}
