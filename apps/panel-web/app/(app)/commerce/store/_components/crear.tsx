"use client";

import Link from "next/link";

import { pedir } from "@/app/(app)/commerce/store/_components/api";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { RUTA_MEJORAR_PLAN, TEXTO_MEJORAR_PLAN } from "@/lib/plan-limite";
import { tiendaInicial } from "@/lib/tienda";
import { useAction } from "@/lib/use-action";
import { t } from "@/lib/i18n";

/** Sin tienda todavía. Con IA o sin ella primero se crea la plantilla: si la IA falla, ya hay con qué empezar. */
export function CrearTienda({ nombre, puedeEditar, incluida, conIA }: { nombre: string; puedeEditar: boolean; incluida: boolean; conIA: boolean }) {
  const { run, pending } = useAction();
  const crear = (ia: boolean) => void run(async () => {
    const r = await pedir("PUT", "/borrador", { config: tiendaInicial(nombre), lock_version: 0 });
    if (!r.ok) return r;
    // El editor abre las preguntas al ver esta marca.
    if (ia) window.history.replaceState(null, "", "?ia=1");
    return { ok: true, success: ia ? t("Your template is ready. Now answer the questions.") : t("Your store is ready to edit.") };
  });
  return (
    <Card>
      <EmptyState
        title={t("You don't have a store yet")}
        description={
          !puedeEditar
            ? t("Ask whoever manages the business to create it.")
            : !incluida
              ? t("Start with a simple one: cover, products, contact and footer. No one sees it until you publish it. To publish it you need a plan that includes it.")
              : conIA
                ? t("Tell the AI what you sell and choose between two proposals, or start with a simple template. No one sees it until you publish it.")
                : t("Start with a simple one: cover, products, contact and footer. No one sees it until you publish it.")
        }
        action={
          puedeEditar ? (
            <div className="flex flex-wrap justify-center gap-2">
              {incluida && conIA && <Button variant="accent" loading={pending} onClick={() => crear(true)}>{t("Create with AI")}</Button>}
              <Button variant={incluida && conIA ? "outline" : "accent"} disabled={pending} onClick={() => crear(false)}>{t("Start with the template")}</Button>
              {!incluida && <Button asChild variant="outline"><Link href={RUTA_MEJORAR_PLAN}>{TEXTO_MEJORAR_PLAN()}</Link></Button>}
            </div>
          ) : undefined
        }
      />
    </Card>
  );
}
