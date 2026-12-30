"use client";

import { useState } from "react";

import { pedir } from "@/app/(app)/comercio/tienda/_components/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { EstadoDeError, BotonReintentar } from "@/components/ui/estado-de-error";
import { formatFechaHora } from "@/lib/fechas";
import type { Version, Versiones } from "@/lib/tienda";
import { useAction } from "@/lib/use-action";

export function Anteriores({ versiones, publicada, zona, alVer, alVolver }: {
  versiones: Versiones | null;
  publicada: string | null;
  zona: string;
  alVer?: (id: string) => void;
  alVolver?: (version: Version) => void;
}) {
  const [mas, setMas] = useState<{ items: Version[]; siguiente: number | null } | null>(null);
  const { run, pending } = useAction({ refresh: false, exitoSilencioso: true });
  if (!versiones) {
    return <EstadoDeError forma="en-linea" titulo="No pudimos cargar las publicaciones" accion={<BotonReintentar />} />;
  }
  const items = [...versiones.items, ...(mas?.items ?? [])];
  const siguiente = mas ? mas.siguiente : (versiones.next_before ?? null);
  const verMas = () => void run(async () => {
    const r = await pedir<Versiones>("GET", `/versiones?publicadas=true&limit=20&before=${siguiente}`);
    if (!r.ok) return r;
    setMas({ items: [...(mas?.items ?? []), ...r.data.items], siguiente: r.data.next_before ?? null });
    return { ok: true };
  });
  return (
    <Card>
      <CardHeader>
        <CardTitle as="h2">Publicaciones anteriores</CardTitle>
        <CardDescription>Cada vez que publicas se guarda una copia. Puedes volver a cualquiera.</CardDescription>
      </CardHeader>
      {items.length === 0 ? (
        <EmptyState title="Todavía no has publicado" description="Aquí verás cada publicación de tu tienda." />
      ) : (
        <ul className="flex flex-col">
          {items.map((v) => {
            const fecha = formatFechaHora(v.first_published_at, zona);
            return (
              <li key={v.id} className="flex flex-wrap items-center gap-3 border-t border-border-soft px-5 py-3">
                <span className="flex-1 text-sm text-headline">{fecha}</span>
                {v.id === publicada && <Badge variant="success">La actual</Badge>}
                {alVer && <Button type="button" size="sm" variant="ghost" aria-label={`Ver la publicación del ${fecha}`} onClick={() => alVer(v.id)}>Ver</Button>}
                {alVolver && v.id !== publicada && <Button type="button" size="sm" variant="outline" aria-label={`Volver a la publicación del ${fecha}`} onClick={() => alVolver(v)}>Volver a esta</Button>}
              </li>
            );
          })}
        </ul>
      )}
      {siguiente && <div className="border-t border-border-soft p-4"><Button type="button" variant="ghost" loading={pending} onClick={verMas}>Ver más</Button></div>}
    </Card>
  );
}
