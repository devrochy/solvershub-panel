import { CargandoVentas } from "@/app/(app)/commerce/_components/cargando";
import { t } from "@/lib/i18n";

export default function CargandoCategorias() {
  return <CargandoVentas que={t("the categories")} />;
}
