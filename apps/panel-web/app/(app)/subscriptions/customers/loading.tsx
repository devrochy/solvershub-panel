import { CargandoLista } from "@/components/domain/cargando-lista";
import { t } from "@/lib/i18n";

export default function Cargando() {
  return <CargandoLista que={t("customers with a subscription")} />;
}
