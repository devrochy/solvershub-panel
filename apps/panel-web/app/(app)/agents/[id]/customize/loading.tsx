import { CargandoVista } from "@/app/(app)/agents/_components/cargando";
import { t } from "@/lib/i18n";

export default function CargandoEditor() {
  return <CargandoVista que={t("the editor")} />;
}
