"use client";

import { pedir } from "@/app/(app)/commerce/store/_components/api";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { tiendaInicial } from "@/lib/tienda";
import { useAction } from "@/lib/use-action";
import { t } from "@/lib/i18n";

/** Sin tienda todavía: la crea con lo mínimo para empezar a editarla. Nada sale al público. */
export function CrearTienda({ nombre, puedeEditar, incluida }: { nombre: string; puedeEditar: boolean; incluida: boolean }) {
  const { run, pending } = useAction();
  const crear = () => void run(async () => {
    const r = await pedir("PUT", "/borrador", { config: tiendaInicial(nombre), lock_version: 0 });
    return r.ok ? { ok: true, success: t("Your store is ready to edit.") } : r;
  });
  return (
    <Card>
      <EmptyState
        title={t("You don't have a store yet")}
        description={
          puedeEditar
            ? (incluida ? t("Start with a simple one: cover, products, contact and footer. No one sees it until you publish it.") : t("Start with a simple one: cover, products, contact and footer. No one sees it until you publish it. To publish it you need a plan that includes it."))
            : t("Ask whoever manages the business to create it.")
        }
        action={puedeEditar ? <Button variant="accent" loading={pending} onClick={crear}>{t("Create my store")}</Button> : undefined}
      />
    </Card>
  );
}
