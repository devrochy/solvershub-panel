"use client";

import { useCallback, useEffect, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm";
import {
  ESTADO_AVISO,
  mensajeDeErrorAlRetirar,
  mostrarEnFicha,
  ORIGEN_AVISO,
  puedeRetirarDatos,
  type ConsentimientoDatos,
} from "@/lib/aviso-datos";
import { useFormato } from "@/components/shell/formato";
import { useAction } from "@/lib/use-action";
import { t } from "@/lib/i18n";

/**
 * Tratamiento de datos del cliente (HU-CRM-16): si ya se le mostró el aviso y qué respondió, con quién y
 * cuándo. Solo aparece cuando el negocio tiene el aviso activo o el cliente ya tiene historia. Solo el
 * propietario (o la plataforma) puede retirar los datos del cliente; el servidor lo exige igual (agent-core#692),
 * así que a un colaborador se le muestra el estado sin el botón: se anota que no autoriza guardarlos y se borran de su perfil; los
 * pedidos, citas y demás registros de los módulos no se tocan desde aquí.
 */
export function ConsentimientoDatosDelCliente({
  leadId,
  puedeRetirar = false,
}: {
  leadId: string;
  /** Propietario o admin de plataforma. Sin esto no se ofrece «Retirar sus datos». */
  puedeRetirar?: boolean;
}) {
  const { fechaHora } = useFormato();
  const [datos, setDatos] = useState<ConsentimientoDatos | null>(null);
  const [retirados, setRetirados] = useState<string[] | null>(null);
  const confirm = useConfirm();
  const accion = useAction({ refresh: false });

  const cargar = useCallback(async () => {
    const res = await fetch(`/api/leads/${leadId}/data-consent`);
    if (res.ok) setDatos((await res.json()) as ConsentimientoDatos);
  }, [leadId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial: los setState ocurren después del await
    void cargar();
  }, [cargar]);

  async function retirar() {
    const ok = await confirm({
      title: t("Withdraw this customer's data?"),
      description:
        t("The personal data the assistant saved in their profile is deleted, and it's noted that they don't authorize storing it. Their orders, appointments, and other records are kept."),
      confirmLabel: t("Withdraw data"),
      destructive: true,
    });
    if (!ok) return;
    const hecho = await accion.run(async () => {
      const res = await fetch(`/api/leads/${leadId}/data-consent/revoke`, { method: "POST" });
      const json = (await res.json().catch(() => ({}))) as { error?: string; datos_retirados?: string[] };
      if (res.ok) setRetirados(json.datos_retirados ?? []);
      return {
        ok: res.ok,
        status: res.status,
        error: mensajeDeErrorAlRetirar(res.status, json.error),
        success: t("Data withdrawn."),
      };
    });
    if (hecho) await cargar();
  }

  if (!mostrarEnFicha(datos) || !datos) return null;
  const estado = ESTADO_AVISO[datos.estado];
  const ultimo = datos.historial[0];

  return (
    <section aria-labelledby="ficha-consentimiento-datos" className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h3 id="ficha-consentimiento-datos" className="text-sm font-semibold text-headline">
          {t("Data processing")}
        </h3>
        <Badge variant={estado.tono}>{estado.etiqueta}</Badge>
      </div>
      {ultimo && (
        <p className="text-xs text-text-soft">
          {t("{ORIGEN_AVISO}, by {quien}, {fechaHora}{value}", { ORIGEN_AVISO: ORIGEN_AVISO[ultimo.origen] ?? ultimo.origen, quien: ultimo.quien, fechaHora: fechaHora(ultimo.created_at), value: ultimo.evidencia ? ` · ${ultimo.evidencia}` : "" })}
        </p>
      )}
      {retirados && (
        <p role="status" className="text-xs text-text-soft">
          {retirados.length > 0
            ? t("{length} item(s) removed from the profile. Records of orders, appointments, and other modules are kept.", { length: retirados.length })
            : t("There was no profile data to withdraw. Module records are kept.")}
        </p>
      )}
      {puedeRetirar && puedeRetirarDatos(datos) && (
        <Button size="sm" variant="outline" onClick={() => void retirar()} disabled={accion.pending}>
          {t("Withdraw their data")}
        </Button>
      )}
    </section>
  );
}
