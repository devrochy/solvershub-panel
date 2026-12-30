"use client";

import { useState } from "react";

import { CampoDireccion } from "@/app/(app)/comercio/tienda/_components/direccion";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import type { Tienda } from "@/lib/tienda";

type Comun = { tienda: Tienda; pendiente: boolean; alCerrar: () => void };

/** Publica lo guardado. La primera vez también se elige la dirección, que queda reservada para siempre. */
export function DialogoPublicar({ tienda, pendiente, alCerrar, marca, alVerPrevia, alPublicar }: Comun & {
  marca: string;
  alVerPrevia: () => void;
  alPublicar: (direccion?: string) => void;
}) {
  const primera = !tienda.subdominio;
  const [direccion, setDireccion] = useState<string | null>(null);
  return (
    <Dialog open onOpenChange={(si) => !si && alCerrar()}>
      <DialogContent
        title={primera ? "Publica tu tienda" : "Publicar los cambios"}
        description={
          tienda.status === "pausada"
            ? "Se publica lo que guardaste, pero la tienda sigue pausada hasta que la reanudes."
            : "Lo que guardaste queda a la vista de todos. Si no lo has revisado, abre antes la vista previa."
        }
      >
        <div className="flex flex-col gap-5">
          {primera && (
            <>
              <CampoDireccion inicial={marca} alElegir={setDireccion} />
              <p className="text-sm text-body">Esta dirección queda reservada para tu negocio. Podrás cambiarla y la anterior seguirá llevando a tu tienda.</p>
            </>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="outline" onClick={alVerPrevia}>Vista previa</Button>
            <Button type="button" variant="accent" loading={pendiente} disabled={primera && !direccion} onClick={() => alPublicar(direccion ?? undefined)}>Publicar</Button>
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
      <DialogContent title="Cambiar la dirección" description="Cambia de inmediato. La dirección anterior seguirá llevando a tu tienda.">
        <div className="flex flex-col gap-5">
          <CampoDireccion inicial={tienda.subdominio ?? ""} actual={tienda.subdominio} alElegir={setDireccion} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={alCerrar}>Cancelar</Button>
            <Button type="button" variant="accent" loading={pendiente} disabled={!direccion} onClick={() => direccion && alCambiar(direccion)}>Cambiar dirección</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
