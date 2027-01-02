import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Marca } from "@/components/ui/marca";
import { t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Page not found") };
}

/** 404 en español con salida al inicio (HU-UI-03). */
export default function NoEncontrada() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 px-4 text-center">
      <Marca pieza="wordmark" className="h-8 w-auto" />
      <h1 className="font-display text-sh-h1 text-headline">{t("This page doesn't exist")}</h1>
      <p className="max-w-md text-sm text-body">
        {t("The link may be mistyped or the section may have moved. From Overview you can reach the whole panel.")}
      </p>
      <Button asChild>
        <Link href="/dashboard">{t("Go to Overview")}</Link>
      </Button>
    </main>
  );
}
