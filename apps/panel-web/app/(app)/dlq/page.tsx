import { PageHeader } from "@/components/ui/page-header";
import { FallidosContenido, pedirFallidos } from "./_components/fallidos-contenido";
import { t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Failed messages") };
}

const DESCRIPCION_FALLIDOS = () => t("Customer messages the assistant couldn't process. Retrying puts them back in the queue.");

export default async function DlqPage() {
  const [res, eventsRes, zona] = await pedirFallidos();
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("Failed messages")} description={DESCRIPCION_FALLIDOS()} helpSection="tools" />
      <FallidosContenido res={res} eventsRes={eventsRes} zona={zona} />
    </div>
  );
}
