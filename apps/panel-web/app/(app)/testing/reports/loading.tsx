import { CargandoLista } from "../_components/cargando";
import { t } from "@/lib/i18n";

export default function Cargando() {
  return <CargandoLista que={t("the reports||los-informes")} />;
}
