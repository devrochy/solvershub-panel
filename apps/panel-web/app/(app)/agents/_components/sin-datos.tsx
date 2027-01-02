import Link from "next/link";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { t } from "@/lib/i18n";

/**
 * Estado vacío de una pestaña del agente: explica qué va a aparecer y cómo probarlo (el chat
 * web de su conexión), en vez de una tabla en blanco.
 */
export function SinDatos({ que, nombre }: { que: string; nombre: string }) {
  return (
    <EmptyState
      title={t("No {que} for {nombre} yet", { que, nombre })}
      description={t("They'll show up here as soon as {nombre} serves a customer. To try it, message it from your connection's web chat: every message it answers counts toward this view.", { nombre })}
      action={
        <Button asChild variant="outline" size="sm">
          <Link href="/settings?tab=web-chat">{t("Open web chat")}</Link>
        </Button>
      }
    />
  );
}
