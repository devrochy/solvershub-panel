"use client";

import { pedir } from "@/app/(app)/comercio/tienda/_components/api";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { tiendaInicial } from "@/lib/tienda";
import { useAction } from "@/lib/use-action";

/** Sin tienda todavía: la crea con lo mínimo para empezar a editarla. Nada sale al público. */
export function CrearTienda({ nombre, puedeEditar, incluida }: { nombre: string; puedeEditar: boolean; incluida: boolean }) {
  const { run, pending } = useAction();
  const crear = () => void run(async () => {
    const r = await pedir("PUT", "/borrador", { config: tiendaInicial(nombre), lock_version: 0 });
    return r.ok ? { ok: true, success: "Tu tienda está lista para editar." } : r;
  });
  return (
    <Card>
      <EmptyState
        title="Aún no tienes tienda"
        description={
          puedeEditar
            ? `Empieza con una sencilla: portada, productos, contacto y pie. Nadie la ve hasta que la publiques.${incluida ? "" : " Para publicarla necesitas un plan que la incluya."}`
            : "Pídele a quien administra el negocio que la cree."
        }
        action={puedeEditar ? <Button variant="accent" loading={pending} onClick={crear}>Crear mi tienda</Button> : undefined}
      />
    </Card>
  );
}
