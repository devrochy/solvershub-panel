import Link from "next/link";

import { Button } from "@/components/ui/button";
import { rutaDePersonalizar } from "@/lib/rutas-de-agente";
import { t } from "@/lib/i18n";

/** Acción principal de la ficha (SPEC-47, HU-AOS-80): «Personalizar» abre el recorrido del agente. */
export function BotonPersonalizar({ agenteId }: { agenteId: string }) {
  return (
    <Button asChild variant="accent">
      <Link href={rutaDePersonalizar(agenteId)}>{t("Customize")}</Link>
    </Button>
  );
}
