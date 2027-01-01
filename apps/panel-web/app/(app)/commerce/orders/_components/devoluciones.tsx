"use client";

import { useState } from "react";

import {
  AvisoDeFactura,
  CamposDeMotivo,
  cuerpoDelMotivo,
  faltaElMotivo,
  FormularioDePedido,
  type Motivo,
} from "@/app/(app)/commerce/orders/_components/formulario-de-pedido";
import { Button } from "@/components/ui/button";
import { InputNumero } from "@/components/ui/input-numero";
import type { OrderDetail } from "@/lib/api/types";
import { avisoDeInventario, MOTIVOS_DE_DEVOLUCION, porDevolver, type MotivoDeDevolucion } from "@/lib/cobro-y-devolucion";
import { formatMoney } from "@/lib/format";
import { t } from "@/lib/i18n";
import { useClaveDeIntento, type ClaveDeIntento } from "@/lib/use-clave-de-intento";
import { cuandoFue } from "@/lib/ventas";

/** Devolver parte de un pedido ya cobrado (HU-MOS-03). El dinero se devuelve por fuera. */
export function DevolverProductos({ pedido }: { pedido: OrderDetail }) {
  const [abierto, setAbierto] = useState(false);
  const clave = useClaveDeIntento();
  return (
    <>
      <Button type="button" variant="outline" className="min-h-11 self-start" onClick={() => setAbierto(true)}>
        {t("Return products")}
      </Button>
      {abierto && <Formulario pedido={pedido} clave={clave} alCerrar={() => setAbierto(false)} />}
    </>
  );
}

function Formulario({ pedido, clave, alCerrar }: { pedido: OrderDetail; clave: ClaveDeIntento; alCerrar: () => void }) {
  const [cantidades, setCantidades] = useState<Record<string, number>>({});
  const [motivo, setMotivo] = useState<Motivo<MotivoDeDevolucion>>({ motivo: "", nota: "" });
  // Lo que queda manda: otra persona pudo devolver el mismo producto con el diálogo abierto.
  const unidades = (l: OrderDetail["line_items"][number]) => Math.min((l.id && cantidades[l.id]) || 0, porDevolver(l));
  const items = pedido.line_items.flatMap((l) => (l.id && unidades(l) > 0 ? [{ order_item_id: l.id, quantity: unidades(l) }] : []));

  return (
    <FormularioDePedido
      titulo={t("Return products from {public_order_number}", { public_order_number: pedido.public_order_number })}
      descripcion={t("The units go back to stock: don't add them by hand. This doesn't refund the money; do that separately.")}
      ruta={`${encodeURIComponent(pedido.id)}/returns`}
      cuerpo={{ ...cuerpoDelMotivo(motivo), items }}
      falta={items.length === 0 ? t("Enter how many units they returned.") : faltaElMotivo(motivo)}
      enviar={t("Record the return")}
      hecho={t("{public_order_number}: return recorded.", { public_order_number: pedido.public_order_number })}
      clave={clave}
      alCerrar={alCerrar}
    >
      <ul className="flex flex-col">
        {pedido.line_items.map((l) => {
          const quedan = porDevolver(l);
          if (!l.id || quedan === 0) return null;
          const id = l.id;
          return (
            <li key={id} className="flex items-center justify-between gap-3 border-t border-border-soft py-2 text-sm first:border-t-0">
              <span className="flex min-w-0 flex-col">
                <span className="text-body">{l.name}</span>
                <span className="text-xs text-text-soft">{t("Up to {quedan}", { quedan })}</span>
              </span>
              <InputNumero
                aria-label={t("Units of {name} returned", { name: l.name })}
                className="w-20"
                value={unidades(l)}
                min={0}
                max={quedan}
                onValueChange={(n) => setCantidades((c) => ({ ...c, [id]: n }))}
              />
            </li>
          );
        })}
      </ul>
      <CamposDeMotivo id="dv" motivos={MOTIVOS_DE_DEVOLUCION} valor={motivo} onChange={setMotivo} />
      {pedido.has_invoice && <AvisoDeFactura />}
    </FormularioDePedido>
  );
}

/** Las devoluciones del pedido, con lo que el cliente había pagado por esas unidades. */
export function HistoriaDeDevoluciones({ pedido, moneda }: { pedido: OrderDetail; moneda: string }) {
  const nombres = new Map(pedido.line_items.map((l) => [l.id, l.name]));
  return (
    <ul className="flex flex-col gap-3 text-sm">
      {pedido.returns.map((d) => {
        const aviso = avisoDeInventario(d);
        return (
          <li key={d.id} className="flex flex-col gap-0.5">
            <span className="flex items-baseline justify-between gap-3">
              <span className="text-body">{d.items.map((i) => `${i.quantity} × ${nombres.get(i.order_item_id) ?? t("Product")}`).join(", ")}</span>
              <span className="shrink-0 tabular-nums text-body">{formatMoney(d.amount, moneda)}</span>
            </span>
            <span className="text-text-soft">
              {[cuandoFue(d.created_at), MOTIVOS_DE_DEVOLUCION[d.reason as MotivoDeDevolucion] ?? d.reason, d.note].filter(Boolean).join(" · ")}
            </span>
            {aviso && <span className="text-status-warning-fg">{aviso}</span>}
          </li>
        );
      })}
    </ul>
  );
}
