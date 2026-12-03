"use client";

import { useEffect, useId, useState } from "react";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { FormFeedback } from "@/components/ui/form-feedback";
import { formasDesde, guardarSeleccion, type FormasDePago } from "@/lib/formas-de-pago";
import { toast } from "@/lib/toast-store";
import {
  alternarTipo,
  DESCRIPCION_DE_KIND,
  mismosIds,
  NOMBRE_DE_KIND,
  type SeleccionDePagos,
  type TiposDePago,
} from "@/lib/tipos-de-pago";

const RUTA_PAGOS = "/configuracion?seccion=pagos";

/**
 * Formas de pago del agente (ADR-0220), dentro de Personalizar › Habilidades: el agente ofrece algunos de los tipos de
 * pago que el negocio registró en Configuración › Pagos. Sin selección propia usa el valor por defecto (todo lo
 * encendido que no es en línea y el pago en línea predeterminado). Se guarda aparte del borrador del agente.
 */
export function FormasDePagoDelAgente({
  agenteId,
  puedeEditar,
  onGuardado,
}: {
  agenteId: string;
  puedeEditar: boolean;
  /** Quedó guardado: se devuelven las formas ya recalculadas por el servidor (HU-COM-25: el guion se recompone con ellas). */
  onGuardado?: (datos: FormasDePago) => void;
}) {
  const [negocio, setNegocio] = useState<TiposDePago | null>(null);
  const [guardados, setGuardados] = useState<string[]>([]);
  const [elegidos, setElegidos] = useState<string[]>([]);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const base = useId();

  useEffect(() => {
    let vigente = true;
    void (async () => {
      try {
        const [a, b] = await Promise.all([
          fetch("/api/pack/payments/types"),
          fetch(`/api/pack/commerce/agents/${agenteId}/payment-types`),
        ]);
        if (!a.ok || !b.ok) throw new Error();
        const tipos = (await a.json()) as TiposDePago;
        const seleccion = (await b.json()) as SeleccionDePagos;
        if (!vigente) return;
        const ids = seleccion.items.map((t) => t.id);
        setNegocio(tipos);
        setGuardados(ids);
        setElegidos(ids);
      } catch {
        if (vigente) setError("No pudimos cargar los tipos de pago del negocio.");
      }
    })();
    return () => {
      vigente = false;
    };
  }, [agenteId]);

  if (!negocio) return error ? <FormFeedback error={error} /> : <p className="text-sm text-text-soft">Cargando formas de pago…</p>;

  const tipos = negocio.items.filter((t) => t.enabled);
  const sinGuardar = !mismosIds(elegidos, guardados);
  const soloLectura = !puedeEditar || guardando;

  async function guardar() {
    if (!negocio) return;
    setError(null);
    setGuardando(true);
    try {
      const res = await guardarSeleccion(agenteId, negocio.items, elegidos);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setGuardados(res.seleccion);
      setElegidos(res.seleccion);
      onGuardado?.(formasDesde(negocio.items, res.seleccion));
      toast.success("Formas de pago guardadas.");
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-text-soft">
        El agente solo ofrece lo que marques. Los tipos de pago se registran para todo el negocio en{" "}
        <Link className="text-link underline underline-offset-2" href={RUTA_PAGOS}>
          Configuración › Pagos
        </Link>
        . Un agente cobra con una sola cuenta en línea.
      </p>
      <ul className="flex flex-col gap-3">
        {tipos.map((t) => {
          const id = `${base}-${t.id}`;
          return (
            <li key={t.id} className="flex flex-col gap-1.5 rounded-md border border-border-soft p-4" data-tipo={t.kind}>
              <div className="flex flex-wrap items-center gap-2">
                <Checkbox
                  id={id}
                  label={t.nombre}
                  checked={elegidos.includes(t.id)}
                  disabled={soloLectura}
                  onCheckedChange={() => setElegidos((e) => alternarTipo(negocio.items, e, t.id))}
                />
                <Badge variant="neutral">{NOMBRE_DE_KIND[t.kind]}</Badge>
                {t.is_default && <Badge variant="success">Predeterminado</Badge>}
              </div>
              <p className="pl-6 text-sm text-text-soft">{DESCRIPCION_DE_KIND[t.kind]}</p>
            </li>
          );
        })}
      </ul>
      {tipos.length === 0 && <p className="text-sm text-status-warning-fg">El negocio no tiene tipos de pago encendidos.</p>}
      <FormFeedback error={error} />
      {puedeEditar && (
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" loading={guardando} disabled={!sinGuardar} onClick={() => void guardar()}>
            Guardar formas de pago
          </Button>
          {sinGuardar && <span className="text-sm text-status-warning-fg">Hay cambios sin guardar en las formas de pago.</span>}
        </div>
      )}
    </div>
  );
}
