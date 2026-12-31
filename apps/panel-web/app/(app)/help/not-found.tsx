import Link from "next/link";

import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Help page not found") };
}

/**
 * 404 de la Wiki, dentro del panel. Es el mismo para una página que no existe y para una que el
 * nivel de acceso de quien lee no alcanza: no debe distinguirlas.
 */
export default function AyudaNoEncontrada() {
  return (
    <div className="mx-auto flex max-w-lg flex-col items-center gap-4 py-16 text-center">
      <h1 className="font-display text-sh-h1 text-headline">{t("This help page doesn't exist")}</h1>
      <p className="text-sm text-body">
        {t("The link may be mistyped or the page may have moved. From the Wiki home you can reach everything available.")}
      </p>
      <Button asChild>
        <Link href="/help">{t("Go to the Wiki home")}</Link>
      </Button>
    </div>
  );
}
