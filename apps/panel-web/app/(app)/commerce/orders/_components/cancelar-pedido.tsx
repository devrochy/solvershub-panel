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
import type { Order } from "@/lib/api/types";
import { MOTIVOS_DE_CANCELACION, type MotivoDeCancelacion } from "@/lib/cobro-y-devolucion";
import { t } from "@/lib/i18n";

/** Cancelar un pedido sin entregar, con su motivo (HU-MOS-03). */
export function CancelarPedido({ pedido, conFactura, alCerrar }: { pedido: Order; conFactura: boolean; alCerrar: () => void }) {
  const [motivo, setMotivo] = useState<Motivo<MotivoDeCancelacion>>({ motivo: "", nota: "" });
  return (
    <FormularioDePedido
      titulo={t("Cancel order {public_order_number}?", { public_order_number: pedido.public_order_number })}
      descripcion={
        pedido.payment_status === "pagado"
          ? t("Its products go back to stock: don't add them by hand. The customer already paid: return the money and then record the refund on this order.")
          : t("Its products go back to stock: don't add them by hand.")
      }
      ruta={`${encodeURIComponent(pedido.id)}/cancel`}
      cuerpo={cuerpoDelMotivo(motivo)}
      falta={faltaElMotivo(motivo)}
      enviar={t("Cancel the order")}
      destructivo
      hecho={t("{public_order_number}: canceled. Its products went back to stock.", { public_order_number: pedido.public_order_number })}
      alCerrar={alCerrar}
    >
      <CamposDeMotivo id="cp" motivos={MOTIVOS_DE_CANCELACION} valor={motivo} onChange={setMotivo} />
      {conFactura && <AvisoDeFactura />}
    </FormularioDePedido>
  );
}
