import { Plus } from "lucide-react";

import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { TablaResponsiva } from "@/components/domain/tabla-responsiva";
import { StatusBadge } from "@/components/domain/status-badge";
import { ListPage } from "@/components/templates/list-page";
import { Button } from "@/components/ui/button";
import { type Column } from "@/components/ui/data-table";
import { apiFetch } from "@/lib/api/server";
import { puedeEscribirCobranza } from "@/lib/cobranza/permisos";
import { CARTERA_STATUS } from "@/lib/cobranza/presentacion";
import { formatCop, formatNumber } from "@/lib/format";
import {
  PortfolioFormDialog,
  PortfolioRowActions,
  type Cartera,
  type Gestor,
} from "./_components/portfolio-dialog";
import { BuscarCliente } from "./_components/buscar-cliente";
import { t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Portfolios") };
}

type FilaDeReporte = { cartera: string; clientes: number; saldo: number; vencidas: number };

export default async function CarterasPage() {
  const [res, gestoresRes, reportesRes, puedeEditar] = await Promise.all([
    apiFetch<Cartera[]>("/pack/cobranza/portfolios"),
    apiFetch<Gestor[]>("/pack/cobranza/collectors"),
    apiFetch<{ filas: FilaDeReporte[] }>("/pack/cobranza/reports"),
    puedeEscribirCobranza("carteras"),
  ]);
  const gestores = gestoresRes.ok ? gestoresRes.data : [];
  const nuevaCartera = puedeEditar ? (
    <PortfolioFormDialog
      gestores={gestores}
      trigger={
        <Button variant="accent">
          <Plus className="h-4 w-4" aria-hidden /> {t("New portfolio")}
        </Button>
      }
    />
  ) : undefined;
  const header = { title: t("Portfolios"), helpSection: "cobranza", actions: nuevaCartera };
  if (!res.ok) {
    return (
      <ListPage header={header}>
        <ErrorDeCarga titulo={t("Couldn't load the portfolios")} detalle={res.error} />
      </ListPage>
    );
  }

  // Las cifras vienen del consolidado; quien no puede ver reportes ve la lista sin ellas.
  const reporte = new Map((reportesRes.ok ? reportesRes.data.filas : []).map((f) => [f.cartera, f]));
  const conCifras = reportesRes.ok;

  const columns: Column<Cartera>[] = [
    {
      key: "nombre",
      header: t("Portfolio"),
      cell: (c) => (
        <div className="flex flex-col">
          <span className="font-medium text-headline">{c.nombre}</span>
          <span className="text-xs text-text-soft">{c.gestor ?? t("No collector")}</span>
        </div>
      ),
    },
    ...(conCifras
      ? ([
          { key: "clientes", header: t("Customers"), align: "right", cell: (c) => formatNumber(reporte.get(c.nombre)?.clientes ?? 0) },
          { key: "saldo", header: t("Balance"), align: "right", cell: (c) => formatCop(reporte.get(c.nombre)?.saldo ?? 0) },
          { key: "vencidas", header: t("Overdue installments"), align: "right", cell: (c) => formatNumber(reporte.get(c.nombre)?.vencidas ?? 0) },
        ] satisfies Column<Cartera>[])
      : []),
    {
      key: "condiciones",
      header: t("Terms"),
      className: "max-xl:hidden",
      cell: (c) => (
        <span className="whitespace-nowrap text-body">
          {t("{num_cuotas} installments · {tipo_interes}%", { num_cuotas: c.num_cuotas, tipo_interes: c.tipo_interes })}
        </span>
      ),
    },
    { key: "estatus", header: t("Status"), cell: (c) => <StatusBadge value={c.estatus} map={CARTERA_STATUS} /> },
    ...(puedeEditar
      ? ([
          {
            key: "acciones",
            header: <span className="sr-only">{t("Actions")}</span>,
            align: "right",
            className: "w-10",
            cell: (c) => (
              <div className="relative z-10 w-fit">
                <PortfolioRowActions cartera={c} gestores={gestores} />
              </div>
            ),
          },
        ] satisfies Column<Cartera>[])
      : []),
  ];

  return (
    <ListPage header={header} filters={<BuscarCliente />}>
      <TablaResponsiva
        etiqueta={t("Portfolios")}
        columns={columns}
        rows={res.data}
        getRowKey={(c) => c.id}
        getRowHref={(c) => `/collections/portfolios/${c.id}`}
        getRowLabel={(c) => t("Open the portfolio {nombre}", { nombre: c.nombre })}
        emptyTitle={puedeEditar ? t("Create your first portfolio") : t("No portfolios yet")}
        emptyDescription={t("A portfolio groups customers and loans, and you assign it a collector.")}
        emptyAction={nuevaCartera}
        filaCelular={(c) => ({
          titulo: c.nombre,
          detalle: conCifras
            ? t("{gestor} · {number} overdue installments", { gestor: c.gestor ?? t("No collector"), number: formatNumber(reporte.get(c.nombre)?.vencidas ?? 0) })
            : (c.gestor ?? t("No collector")),
          fin: conCifras ? formatCop(reporte.get(c.nombre)?.saldo ?? 0) : undefined,
          href: `/collections/portfolios/${c.id}`,
          accion: puedeEditar ? <PortfolioRowActions cartera={c} gestores={gestores} /> : undefined,
        })}
      />
    </ListPage>
  );
}
