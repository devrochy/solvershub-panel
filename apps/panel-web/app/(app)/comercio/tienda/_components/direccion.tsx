"use client";

import { useEffect, useState } from "react";

import { pedir } from "@/app/(app)/comercio/tienda/_components/api";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { Direccion } from "@/lib/tienda";

const ESPERA_MS = 500;

/** Escribe un nombre y dice qué dirección queda y si está libre. `alElegir` recibe el nombre libre, o `null`. */
export function CampoDireccion({ inicial, actual, alElegir }: { inicial: string; actual?: string | null; alElegir: (nombre: string | null) => void }) {
  const [texto, setTexto] = useState(inicial);
  const [res, setRes] = useState<{ de: string; dato?: Direccion; error?: string } | null>(null);
  const nombre = texto.trim();
  const vigente = res?.de === nombre ? res : null;
  const dato = vigente?.dato;
  const esLaActual = !!dato && dato.subdominio === actual;

  useEffect(() => {
    if (!nombre) return;
    let vale = true;
    const reloj = setTimeout(async () => {
      const r = await pedir<Direccion>("GET", `/subdominio/disponible?nombre=${encodeURIComponent(nombre)}`);
      if (!vale) return;
      setRes({ de: nombre, ...(r.ok ? { dato: r.data } : { error: r.error }) });
      alElegir(r.ok && r.data.disponible && r.data.subdominio !== actual ? r.data.subdominio : null);
    }, ESPERA_MS);
    return () => {
      vale = false;
      clearTimeout(reloj);
    };
  }, [nombre, actual, alElegir]);

  const ocupada = !!dato && !dato.disponible && !esLaActual;
  return (
    <div className="flex flex-col gap-2">
      <Field label="Dirección" htmlFor="t-direccion" error={vigente?.error ?? (ocupada ? "Esa dirección no está disponible. Prueba otra." : undefined)}>
        <Input id="t-direccion" maxLength={120} autoComplete="off" spellCheck={false} value={texto} onChange={(e) => { setTexto(e.target.value); alElegir(null); }} />
      </Field>
      <p aria-live="polite" className="min-h-5 break-all text-sm text-body">
        {!nombre || ocupada || vigente?.error ? "" : !dato ? "Revisando si está libre…" : esLaActual ? "Es la dirección que ya tienes." : `Queda así: ${dato.url}`}
      </p>
      {ocupada && dato.alternativas.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {dato.alternativas.map((a) => <Button key={a} type="button" size="sm" variant="outline" onClick={() => { setTexto(a); alElegir(null); }}>{a}</Button>)}
        </div>
      )}
    </div>
  );
}
