import Link from "next/link";

import { AVISO_SIN_CANAL } from "@/lib/asistente-personal";
import { t } from "@/lib/i18n";

/**
 * Aviso de un asistente personal que se puede probar pero aún no atiende por ningún canal (HU-PERS-09). Va con la
 * prueba, no la bloquea: dice qué falta y adónde ir.
 */
export function AvisoSinCanal({ publicarHref }: { publicarHref?: string }) {
  return (
    <div role="status" className="rounded-md bg-status-warning-bg px-3 py-2 text-sm text-status-warning-fg">
      <p>{AVISO_SIN_CANAL()}</p>
      {publicarHref && (
        <Link href={publicarHref} className="font-medium underline underline-offset-2">
          {t("Publish it on a restricted connection")}
        </Link>
      )}
    </div>
  );
}
