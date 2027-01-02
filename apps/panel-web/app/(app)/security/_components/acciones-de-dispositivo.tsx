"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Ban, Trash2 } from "lucide-react";

import { MenuDeFila } from "@/components/domain/menu-de-fila";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm";
import { Dialog, DialogClose, DialogContent } from "@/components/ui/dialog";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { Field } from "@/components/ui/field";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Textarea } from "@/components/ui/textarea";
import {
  RUTA_DE_ACCION,
  cuerpoDeAccion,
  equipoEnPalabras,
  mensajeDeAccionRechazada,
  quienEs,
  type AccionDispositivo,
  type DispositivoAcceso,
} from "@/lib/seguridad";
import { useAction, type ActionResult } from "@/lib/use-action";
import { localized, t } from "@/lib/i18n";

const EXITO: Record<AccionDispositivo, string> = localized(() => ({
  aprobar: t("Device approved."),
  reactivar: t("Device reactivated."),
  bloquear: t("Device blocked."),
  dar_de_baja: t("Device removed."),
}));

/**
 * Acciones de un equipo (SEG-01, SEG-03). Solo recibe las que la API aceptaría para quien mira
 * (`accionesDeDispositivo`). La del estado va con texto («Aprobar», «Reactivar»); bloquear y dar de
 * baja, en «Más acciones». En «Necesita atención» (`atencion`) un equipo pendiente ofrece
 * «Rechazar» y «Aprobar» a la vista. Cada acción manda el estado que se veía: si el equipo cambió
 * mientras tanto (409), se refresca y se explica.
 */
export function AccionesDeDispositivo({
  dispositivo,
  acciones,
  atencion = false,
}: {
  dispositivo: DispositivoAcceso;
  acciones: AccionDispositivo[];
  atencion?: boolean;
}) {
  const confirm = useConfirm();
  const router = useRouter();
  const { run, pending } = useAction();
  const [bloqueando, setBloqueando] = useState(false);
  const [alcance, setAlcance] = useState<"cuenta" | "equipo">("cuenta");
  const [motivo, setMotivo] = useState("");
  const quien = quienEs(dispositivo.cuenta);
  const nombre = t("{quien}'s {equipoEnPalabras}", { equipoEnPalabras: equipoEnPalabras(dispositivo), quien });

  async function enviar(accion: AccionDispositivo, extra: { motivo?: string; alcance?: "cuenta" | "equipo" } = {}) {
    const res = await fetch(`/api/access/devices/${dispositivo.id}/${RUTA_DE_ACCION[accion]}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(cuerpoDeAccion(accion, dispositivo, extra)),
    });
    if (res.ok) return { ok: true, status: res.status, success: EXITO[accion] } satisfies ActionResult;
    const json = (await res.json().catch(() => ({}))) as { error?: string; code?: string | null };
    // Otro dueño ya cambió el equipo: se vuelve a leer la lista para que se vea su estado real.
    if (res.status === 409) router.refresh();
    return {
      ok: false,
      status: res.status,
      error: mensajeDeAccionRechazada(res.status, json.code ?? undefined, json.error),
    } satisfies ActionResult;
  }

  async function pedir(accion: AccionDispositivo) {
    if (accion === "bloquear") {
      setBloqueando(true);
      return;
    }
    if (accion === "dar_de_baja") {
      const pendiente = dispositivo.estado === "pendiente";
      const ok = await confirm({
        title: pendiente ? t("Reject {nombre}?", { nombre }) : t("Remove {nombre}?", { nombre }),
        description:
          t("The device leaves the list. If its role needs approval, it will have to request it again to get back in."),
        confirmLabel: pendiente ? t("Decline") : t("Deactivate"),
        destructive: true,
      });
      if (!ok) return;
    }
    await run(() => enviar(accion));
  }

  async function bloquear() {
    const ok = await run(() => enviar("bloquear", { alcance, motivo }));
    if (ok) {
      setBloqueando(false);
      setMotivo("");
      setAlcance("cuenta");
    }
  }

  if (acciones.length === 0) return null;
  const principal = acciones.find((a) => a === "aprobar" || a === "reactivar");
  const enMenu = acciones.filter((a) => a === "bloquear" || (a === "dar_de_baja" && !(atencion && dispositivo.estado === "pendiente")));

  return (
    <div className="flex items-center justify-end gap-2">
      {atencion && dispositivo.estado === "pendiente" && acciones.includes("dar_de_baja") && (
        <Button type="button" variant="outline" size="sm" onClick={() => void pedir("dar_de_baja")} disabled={pending} aria-label={t("Reject {nombre}", { nombre })}>
          {t("Decline")}
        </Button>
      )}
      {principal && (
        <Button
          type="button"
          variant={atencion ? "accent" : "outline"}
          size="sm"
          onClick={() => void pedir(principal)}
          disabled={pending}
          aria-label={principal === "aprobar" ? t("Approve {nombre}", { nombre }) : t("Reactivate {nombre}||reactivar", { nombre })}
        >
          {principal === "aprobar" ? t("Approve") : t("Resume||reactivar")}
        </Button>
      )}
      {enMenu.length > 0 && (
        <MenuDeFila etiqueta={t("More actions for {nombre}", { nombre })}>
          {enMenu.includes("bloquear") && (
            <DropdownMenuItem icon={<Ban aria-hidden />} onSelect={() => void pedir("bloquear")} disabled={pending}>
              {t("Block||bloquear")}
            </DropdownMenuItem>
          )}
          {enMenu.includes("dar_de_baja") && (
            <DropdownMenuItem tone="danger" icon={<Trash2 aria-hidden />} onSelect={() => void pedir("dar_de_baja")} disabled={pending}>
              {dispositivo.estado === "pendiente" ? t("Decline") : t("Deactivate")}
            </DropdownMenuItem>
          )}
        </MenuDeFila>
      )}
      <Dialog open={bloqueando} onOpenChange={setBloqueando}>
        <DialogContent title={t("Block device")} description={t("{quien}'s {equipoEnPalabras}||de", { equipoEnPalabras: equipoEnPalabras(dispositivo), quien })} className="max-w-md">
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium text-headline">{t("What gets blocked?")}</span>
              <SegmentedControl
                label={t("What gets blocked")}
                value={alcance}
                onChange={(v) => setAlcance(v === "equipo" ? "equipo" : "cuenta")}
                options={[
                  { value: "cuenta", label: t("Only this account") },
                  { value: "equipo", label: t("The whole device") },
                ]}
              />
              <span className="text-sm text-text-soft">
                {alcance === "cuenta"
                  ? t("{quien} won't be able to sign in from this device.", { quien })
                  : t("Nobody will be able to sign in from this device, with any account. Use it if it was lost or is shared.")}
              </span>
            </div>
            <Field label={t("Reason (optional)")} htmlFor={`motivo-${dispositivo.id}`}>
              <Textarea
                id={`motivo-${dispositivo.id}`}
                value={motivo}
                maxLength={300}
                rows={3}
                onChange={(e) => setMotivo(e.target.value)}
                placeholder={t("For example: lost phone")}
              />
            </Field>
            <div className="flex justify-end gap-2">
              <DialogClose asChild>
                <Button type="button" variant="outline">
                  {t("Cancel")}
                </Button>
              </DialogClose>
              <Button type="button" variant="danger" onClick={() => void bloquear()} disabled={pending}>
                {t("Block||bloquear")}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
