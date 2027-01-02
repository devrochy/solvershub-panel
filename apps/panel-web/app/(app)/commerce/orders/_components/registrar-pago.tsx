"use client";

import { useState } from "react";

import { FormularioDePedido } from "@/app/(app)/commerce/orders/_components/formulario-de-pedido";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { InputNumero } from "@/components/ui/input-numero";
import { Select } from "@/components/ui/select";
import type { Order } from "@/lib/api/types";
import { cuerpoDelCobro, faltaParaCobrar } from "@/lib/cobro-y-devolucion";
import { formatMoney } from "@/lib/format";
import { t } from "@/lib/i18n";
import { METODOS_DE_MOSTRADOR } from "@/lib/pedido-de-mostrador";
import { useClaveDeIntento, type ClaveDeIntento } from "@/lib/use-clave-de-intento";

/** Cómo pagó el cliente (HU-MOS-02): en efectivo, cuánto entregó y su cambio; en los demás, la referencia. */
export function RegistrarPago({ pedido, moneda }: { pedido: Order; moneda: string }) {
  const [abierto, setAbierto] = useState(false);
  const clave = useClaveDeIntento();
  return (
    <>
      <Button type="button" variant="outline" className="min-h-11 self-start" onClick={() => setAbierto(true)}>
        {t("Record payment")}
      </Button>
      {abierto && <Formulario pedido={pedido} moneda={moneda} clave={clave} alCerrar={() => setAbierto(false)} />}
    </>
  );
}

function Formulario({ pedido, moneda, clave, alCerrar }: { pedido: Order; moneda: string; clave: ClaveDeIntento; alCerrar: () => void }) {
  const conCentavos = moneda !== "COP";
  const acordado = METODOS_DE_MOSTRADOR.find((m) => m.valor === pedido.payment_method);
  const [metodo, setMetodo] = useState<string>(acordado?.valor ?? "efectivo");
  const [referencia, setReferencia] = useState("");
  const [recibido, setRecibido] = useState(conCentavos ? pedido.total : Math.ceil(pedido.total));
  const cobro = { metodo, referencia, recibido };
  const falta = faltaParaCobrar(cobro, pedido.total);
  const enEfectivo = metodo === "efectivo";

  return (
    <FormularioDePedido
      titulo={t("Record payment for {public_order_number}", { public_order_number: pedido.public_order_number })}
      descripcion={t("Order total: {total}.", { total: formatMoney(pedido.total, moneda) })}
      ruta={`${encodeURIComponent(pedido.id)}/payment-status`}
      cuerpo={cuerpoDelCobro(cobro)}
      falta={falta}
      enviar={t("Record payment")}
      hecho={t("{public_order_number}: payment recorded.", { public_order_number: pedido.public_order_number })}
      clave={clave}
      alCerrar={alCerrar}
    >
      <Field label={t("How they paid")} htmlFor="rp-metodo">
        <Select id="rp-metodo" value={metodo} onChange={(e) => setMetodo(e.target.value)}>
          {METODOS_DE_MOSTRADOR.map((m) => (
            <option key={m.valor} value={m.valor}>
              {m.etiqueta}
            </option>
          ))}
        </Select>
      </Field>
      {enEfectivo ? (
        <>
          <Field label={t("Amount received")} htmlFor="rp-recibido" error={falta ?? undefined} required>
            <InputNumero id="rp-recibido" value={recibido} min={0} decimal={conCentavos} onValueChange={setRecibido} />
          </Field>
          <p className="flex justify-between text-sm" aria-live="polite">
            <span className="text-text-soft">{t("Change||vueltas")}</span>
            <span className="font-medium tabular-nums text-headline">{formatMoney(Math.max(0, recibido - pedido.total), moneda)}</span>
          </p>
        </>
      ) : (
        <Field label={t("Payment reference")} htmlFor="rp-referencia" help={t("The number on the card receipt or the transfer.")} required>
          <Input id="rp-referencia" value={referencia} maxLength={120} autoComplete="off" onChange={(e) => setReferencia(e.target.value)} />
        </Field>
      )}
    </FormularioDePedido>
  );
}
