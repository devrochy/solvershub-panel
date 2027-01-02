import Link from "next/link";

import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";

/** Qué pasó y la salida al Resumen (HU-UI-03). Sin `<main>`: lo pone quien la usa. */
export function NoEncontrada() {
  return (
    <div className="flex flex-col items-center justify-center gap-4 py-16 text-center">
      <h1 className="font-display text-sh-h1 text-headline">{t("This page doesn't exist")}</h1>
      <p className="max-w-md text-sm text-body">
        {t("The link may be mistyped or the section may have moved. From Overview you can reach the whole panel.")}
      </p>
      <Button asChild>
        <Link href="/dashboard">{t("Go to Overview")}</Link>
      </Button>
    </div>
  );
}
