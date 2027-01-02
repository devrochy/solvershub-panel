import { CargandoVentas } from "@/app/(app)/commerce/_components/cargando";
import { t } from "@/lib/i18n";

export default function CargandoTienda() {
  return <CargandoVentas que={t("the store")} filas={4} />;
}
