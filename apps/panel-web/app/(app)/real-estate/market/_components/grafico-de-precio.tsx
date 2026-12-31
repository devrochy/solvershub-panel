"use client";

import { LineChart } from "@/components/dataviz";
import { mesCorto } from "@/lib/inmobiliario-mercado";
import { t } from "@/lib/i18n";

type Props = Omit<React.ComponentProps<typeof LineChart>, "xFormat" | "xHeader">;

/**
 * Cliente porque `xFormat` es una función y una función no cruza la frontera servidor → cliente: la página (servidor)
 * pasa solo datos y el formato del mes se resuelve aquí.
 */
export function GraficoDePrecio(props: Props) {
  return <LineChart {...props} xFormat={mesCorto} xHeader={t("Month")} />;
}
