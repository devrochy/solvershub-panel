"use client";

import { useState } from "react";

import { CampoDireccion } from "@/app/(app)/commerce/store/_components/direccion";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import type { Tienda } from "@/lib/tienda";
import { t } from "@/lib/i18n";

type Comun = { tienda: Tienda; pendiente: boolean; alCerrar: () => void };

/** Publica lo guardado. La primera vez también se elige la dirección, que queda reservada para siempre. */
export function DialogoPublicar({ tienda, pendiente, alCerrar, marca, sinDatosPersonales, alVerPrevia, alPublicar }: Comun & {
  marca: string;
  /** Falta el texto de datos personales: la tienda publicada no recibe pedidos. */
  sinDatosPersonales: boolean;
  alVerPrevia: () => void;
  alPublicar: (direccion: string | undefined, confirmo: boolean) => void;
}) {
  const primera = !tienda.subdominio;
  const [direccion, setDireccion] = useState<string | null>(null);
  const [confirmo, setConfirmo] = useState(false);
  // Lo que escribió la IA se publica solo después de verlo y de aceptarlo (HU-TDA-14).
  const faltaVer = !!tienda.draft?.falta_ver;
  const faltaAceptar = !!tienda.draft?.falta_aceptar;
  return (
    <Dialog open onOpenChange={(si) => !si && alCerrar()}>
      <DialogContent
        title={primera ? t("Publish your store") : t("Publish changes||los")}
        description={
          tienda.status === "pausada"
            ? t("What you saved is published, but the store stays paused until you resume it.")
            : t("What you saved becomes visible to everyone. If you haven't reviewed it, open the preview first.")
        }
      >
        <div className="flex flex-col gap-5">
          {primera && (
            <>
              <CampoDireccion inicial={marca} alElegir={setDireccion} />
              <p className="text-sm text-body">{t("This address is reserved for your business. You can change it and the previous one will keep leading to your store.")}</p>
            </>
          )}
          {(faltaVer || faltaAceptar) && (
            <div className="flex flex-col gap-3 rounded-md border border-border-soft p-4">
              <p role="status" className="text-sm text-body">{faltaVer ? t("Part of this store was written by the AI. Open the preview to see how it looks before publishing.") : t("Part of this store was written by the AI. You've already seen it in the preview.")}</p>
              {faltaAceptar && <Checkbox id="t-confirmo" label={t("I reviewed the store and I can use this brand")} checked={confirmo} onCheckedChange={setConfirmo} />}
            </div>
          )}
          {sinDatosPersonales && (
            <p role="note" className="rounded-md border border-status-warning-border bg-status-warning-bg px-4 py-3 text-sm text-headline">
              {t("The “Personal data” text is missing. The store will show your products but won't take orders until you write it in Settings and publish again.")}
            </p>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant={faltaVer ? "accent" : "outline"} onClick={alVerPrevia}>{t("Preview")}</Button>
            <Button type="button" variant={faltaVer ? "outline" : "accent"} loading={pendiente} disabled={(primera && !direccion) || faltaVer || (faltaAceptar && !confirmo)} onClick={() => alPublicar(direccion ?? undefined, faltaAceptar && confirmo)}>{t("Publish")}</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function DialogoDireccion({ tienda, pendiente, alCerrar, alCambiar }: Comun & { alCambiar: (direccion: string) => void }) {
  const [direccion, setDireccion] = useState<string | null>(null);
  return (
    <Dialog open onOpenChange={(si) => !si && alCerrar()}>
      <DialogContent title={t("Change the address")} description={t("It changes immediately. The previous address will keep leading to your store.")}>
        <div className="flex flex-col gap-5">
          <CampoDireccion inicial={tienda.subdominio ?? ""} actual={tienda.subdominio} alElegir={setDireccion} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={alCerrar}>{t("Cancel")}</Button>
            <Button type="button" variant="accent" loading={pendiente} disabled={!direccion} onClick={() => direccion && alCambiar(direccion)}>{t("Change address")}</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
