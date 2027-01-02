import { ClientesDeModulo, type FiltrosClientesDeModulo } from "@/components/domain/clientes-de-modulo";
import { t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Sales customers") };
}

export default async function ClientesDeVentasPage({ searchParams }: { searchParams: Promise<FiltrosClientesDeModulo> }) {
  return (
    <ClientesDeModulo
      agente="ventas"
      basePath="/commerce/customers"
      titulo={t("Sales customers")}
      descripcion={t("The people Sales has talked with or sold to. Open one to view and correct their sales data.")}
      sp={await searchParams}
      helpSection="leads"
      vacioDescripcion={t("When the Sales agent helps its first customer, they'll appear here.")}
      operable={{
        etapa: "estado_lead",
        filtros: ["clasificacion", "motivo_perdida", "valor"],
        motivoDePerdida: "motivo_perdida",
        valor: "valor",
        pluginDeEtapa: "leads",
        seguimiento: "seguimiento",
      }}
    />
  );
}
