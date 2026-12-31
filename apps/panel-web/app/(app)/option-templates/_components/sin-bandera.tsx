import Link from "next/link";
import { Lock } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { t } from "@/lib/i18n";

/**
 * La función no está activada para el negocio (la API responde 404 `opciones_directas_no_habilitadas`).
 * No es un error: explica qué es, quién la activa y a dónde volver (HU-OPC-06, «bandera apagada»).
 * Al master (`enlaceActivar`, PR 10b) le ofrece ir directo al interruptor del negocio actual; el resto
 * lee el mismo mensaje de siempre.
 */
export function SinBandera({ enlaceActivar }: { enlaceActivar?: string | null }) {
  return (
    <Card>
      <CardContent className="flex flex-col items-center gap-3 px-6 py-12 text-center">
        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-surface-2 text-text-soft" aria-hidden>
          <Lock className="h-5 w-5" />
        </span>
        <h2 className="font-display text-sh-block text-headline">{t("Templates with options aren't turned on for your business")}</h2>
        <p className="max-w-md text-sm text-text-soft">
          {t("They let you send a message with buttons that run an action when tapped, without waiting for the assistant to reply. The SolversHub team turns them on business by business: ask your SolversHub contact to enable it and come back here.")}
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          {enlaceActivar && (
            <Button asChild size="sm">
              <Link href={enlaceActivar}>{t("Go to this business's switch")}</Link>
            </Button>
          )}
          <Button asChild variant="outline" size="sm">
            <Link href="/messages">{t("Back to Messages")}</Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
