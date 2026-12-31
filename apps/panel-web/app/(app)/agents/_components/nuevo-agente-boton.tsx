"use client";

import Link from "next/link";

import { AvisoLimiteDePlan } from "@/components/domain/aviso-limite-de-plan";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { t } from "@/lib/i18n";

/**
 * «Nuevo agente» con el tope del plan delante: con cupo navega al asistente; al tope abre un
 * aviso con «Mejorar mi plan» y no deja empezar un agente que después no se podrá publicar.
 */
export function NuevoAgenteBoton({ aviso }: { aviso: string | null }) {
  if (!aviso) {
    return (
      <Button asChild variant="accent">
        <Link href="/agents/new">{t("New agent")}</Link>
      </Button>
    );
  }
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="accent">{t("New agent")}</Button>
      </DialogTrigger>
      <DialogContent
        title={t("You've reached the agent limit")}
        description={t("Your plan already has all the published agents it includes. To create another one, upgrade your plan first.")}
      >
        <AvisoLimiteDePlan mensaje={aviso} />
        <div className="mt-4 flex justify-end">
          <DialogClose asChild>
            <Button variant="outline">{t("Got it")}</Button>
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}
