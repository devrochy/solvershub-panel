import { PageHeader } from "@/components/ui/page-header";
import { FallidosContenido, pedirFallidos } from "./_components/fallidos-contenido";

export const metadata = { title: "Mensajes fallidos" };

const DESCRIPCION_FALLIDOS = "Mensajes de clientes que el asistente no pudo procesar. Reintentar los vuelve a poner en la fila.";

export default async function DlqPage() {
  const [res, eventsRes, zona] = await pedirFallidos();
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Mensajes fallidos" description={DESCRIPCION_FALLIDOS} helpSection="tools" />
      <FallidosContenido res={res} eventsRes={eventsRes} zona={zona} />
    </div>
  );
}
