import { Plus } from "lucide-react";

import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { TablaResponsiva } from "@/components/domain/tabla-responsiva";
import { StatusBadge } from "@/components/domain/status-badge";
import { ListPage } from "@/components/templates/list-page";
import { Button } from "@/components/ui/button";
import { type Column } from "@/components/ui/data-table";
import { apiFetch } from "@/lib/api/server";
import { puedeEscribirCobranza } from "@/lib/cobranza/permisos";
import { GESTOR_STATUS } from "@/lib/cobranza/presentacion";
import {
  CollectorFormDialog,
  CollectorRowActions,
} from "../_components/collector-dialog";
import { t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Collectors") };
}

type Collector = {
  id: string;
  nombre: string;
  correo: string | null;
  telefono: string | null;
  codigo: string | null;
  estatus: string;
};

export default async function GestoresPage() {
  const [collectorsRes, puedeEditar] = await Promise.all([apiFetch<Collector[]>("/pack/cobranza/collectors"), puedeEscribirCobranza("gestores")]);
  const nuevoGestor = puedeEditar ? (
    <CollectorFormDialog
      trigger={
        <Button variant="accent">
          <Plus className="h-4 w-4" aria-hidden /> {t("New collector")}
        </Button>
      }
    />
  ) : undefined;
  const header = { title: t("Collectors"), description: t("The business's collectors, their details and permissions."), helpSection: "cobranza", actions: nuevoGestor };
  if (!collectorsRes.ok) {
    return (
      <ListPage header={header}>
        <ErrorDeCarga titulo={t("Couldn't load the collectors")} detalle={collectorsRes.error} />
      </ListPage>
    );
  }

  const columns: Column<Collector>[] = [
    { key: "nombre", header: t("Collector"), cell: (g) => <span className="font-medium text-headline">{g.nombre}</span> },
    { key: "correo", header: t("Email"), cell: (g) => <span className="text-body">{g.correo ?? "—"}</span> },
    { key: "telefono", header: t("Phone"), cell: (g) => <span className="whitespace-nowrap tabular-nums text-body">{g.telefono ?? "—"}</span> },
    { key: "estatus", header: t("Status"), cell: (g) => <StatusBadge value={g.estatus} map={GESTOR_STATUS} /> },
    ...(puedeEditar
      ? ([
          {
            key: "acciones",
            header: <span className="sr-only">{t("Actions")}</span>,
            align: "right",
            className: "w-10",
            cell: (g) => <CollectorRowActions collector={g} />,
          },
        ] satisfies Column<Collector>[])
      : []),
  ];

  return (
    <ListPage header={header}>
      <TablaResponsiva
        etiqueta={t("Collectors")}
        columns={columns}
        rows={collectorsRes.data}
        getRowKey={(g) => g.id}
        emptyTitle={t("No collectors")}
        emptyDescription={puedeEditar ? t("Create the first collector with “New collector”.") : ""}
        filaCelular={(g) => ({
          titulo: g.nombre,
          detalle: [g.telefono, GESTOR_STATUS[g.estatus]?.label ?? g.estatus].filter(Boolean).join(" · "),
          accion: puedeEditar ? <CollectorRowActions collector={g} /> : undefined,
        })}
      />
    </ListPage>
  );
}
