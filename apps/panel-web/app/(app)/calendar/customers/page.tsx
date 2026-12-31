import { ClientesDeModulo, type FiltrosClientesDeModulo } from "@/components/domain/clientes-de-modulo";
import { t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Schedule customers") };
}

export default async function ClientesDeAgendaPage({ searchParams }: { searchParams: Promise<FiltrosClientesDeModulo> }) {
  return (
    <ClientesDeModulo
      agente="agenda"
      basePath="/calendar/customers"
      titulo={t("Scheduling")}
      etiquetaDeLista={t("Schedule customers")}
      descripcion={t("People who have booked an appointment. Open one to view and correct their scheduling details.")}
      sp={await searchParams}
      helpSection="leads"
      vacioDescripcion={t("When a customer books their first appointment, they'll show up here.")}
    />
  );
}
