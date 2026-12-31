"use client";

import Link from "next/link";
import { MessageCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Marca } from "@/components/ui/marca";
import { t } from "@/lib/i18n";

/**
 * Cierre del recorrido: el agente ya atiende en el chat de pruebas y lo siguiente es conectar WhatsApp. El título
 * no lleva género («Laura ya está atendiendo», no «ya está listo»), porque el nombre lo elige el dueño (HU-UX-31).
 */
export function PantallaFinal({ nombreDelAgente }: { nombreDelAgente: string }) {
  return (
    <main id="contenido" className="mx-auto flex min-h-screen w-full max-w-xl flex-col items-start justify-center gap-8 px-4 py-12">
      <Marca pieza="horizontal" className="h-20 w-auto" />
      <div className="flex flex-col gap-3">
        <h1 className="font-display text-sh-h1 text-headline">{t("{nombreDelAgente} is up and running", { nombreDelAgente: nombreDelAgente || t("Your agent") })}</h1>
        <p className="text-body">
          {t("It serves your test chat, closed to the public. When you want it to serve your customers, connect your WhatsApp: that's the next step.")}
        </p>
      </div>
      <div className="flex flex-wrap gap-3">
        <Button asChild size="lg" variant="accent">
          <Link href="/connections">
            <MessageCircle className="h-4 w-4" aria-hidden />
            {t("Connect my WhatsApp")}
          </Link>
        </Button>
        <Button asChild size="lg" variant="outline">
          <Link href="/dashboard">{t("Go to Overview")}</Link>
        </Button>
      </div>
    </main>
  );
}
