import Link from "next/link";
import { Settings } from "lucide-react";

import { Button } from "@/components/ui/button";
import { rutaDeAjustes } from "@/lib/ajustes-de-modulo";
import { t } from "@/lib/i18n";

/** «Ajustes» de un módulo (HU-CFG-14): lleva a sus ajustes y a sus validaciones. */
export function BotonAjustesModulo({ pack, modulo }: { pack: string; modulo: string }) {
  return (
    <Button asChild variant="outline">
      <Link href={rutaDeAjustes(pack)} aria-label={t("{modulo} settings", { modulo })}>
        <Settings className="h-4 w-4" aria-hidden /> {t("Settings||ajustes")}
      </Link>
    </Button>
  );
}
