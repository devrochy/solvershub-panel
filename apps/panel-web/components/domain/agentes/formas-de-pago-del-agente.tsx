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
import { t as texto, tr } from "@/lib/i18n";

const RUTA_PAGOS = "/settings?seccion=pagos";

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
        if (vigente) setError(texto("We couldn't load the business's payment types."));
      }
    })();
    return () => {
      vigente = false;
    };
  }, [agenteId]);

  if (!negocio) return error ? <FormFeedback error={error} /> : <p className="text-sm text-text-soft">{texto("Loading payment methods…")}</p>;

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
      toast.success(texto("Payment methods saved."));
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-text-soft">
        {tr("The agent only offers what you check. Payment types are registered for the whole business in <0>Settings › Payments</0>. An agent charges with a single online account.", {}, [(dentro) => <Link className="text-link underline underline-offset-2" href={RUTA_PAGOS}>{dentro}</Link>])}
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
                {t.is_default && <Badge variant="success">{texto("Default")}</Badge>}
              </div>
              <p className="pl-6 text-sm text-text-soft">{DESCRIPCION_DE_KIND[t.kind]}</p>
            </li>
          );
        })}
      </ul>
      {tipos.length === 0 && <p className="text-sm text-status-warning-fg">{texto("The business has no payment types turned on.")}</p>}
      <FormFeedback error={error} />
      {puedeEditar && (
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" loading={guardando} disabled={!sinGuardar} onClick={() => void guardar()}>
            {texto("Save payment methods")}
          </Button>
          {sinGuardar && <span className="text-sm text-status-warning-fg">{texto("There are unsaved changes to the payment methods.")}</span>}
        </div>
      )}
    </div>
  );
}
