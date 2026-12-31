import { AccionesDePlan } from "@/app/(app)/subscriptions/plans/_components/acciones-de-plan";
import { PestanasDePlanes } from "@/app/(app)/subscriptions/plans/_components/pestanas-de-planes";
import { EditorDePlan, PlanDialog } from "@/app/(app)/subscriptions/plans/_components/plan-dialog";
import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { StatusBadge } from "@/components/domain/status-badge";
import { TablaResponsiva } from "@/components/domain/tabla-responsiva";
import { ListPage } from "@/components/templates/list-page";
import type { Column } from "@/components/ui/data-table";
import { apiFetch, getBusinessCurrency } from "@/lib/api/server";
import type { Me, MinimoPagoEnLineaOut, PlanOut } from "@/lib/api/types";
import { PLAN_ESTADO, estadoDelPlan, precioEnPalabras, textoDePrueba } from "@/lib/planes";
import { puedeAdministrar } from "@/lib/suscripciones-admin";
import { t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Plans") };
}

/**
 * Planes (SUS-10): cada fila dice qué incluye, cuánto y cada cuánto; la fila abre su editor
 * (`?plan=`) y dejar de ofrecer o eliminar van en «Más acciones». Sin código a la vista.
 */
export default async function PlanesPage({ searchParams }: { searchParams: Promise<{ plan?: string }> }) {
  const sp = await searchParams;
  const [res, me, minimoRes, moneda] = await Promise.all([
    apiFetch<PlanOut[]>("/pack/pack_subscriptions/planes?incluir_inactivos=true"),
    apiFetch<Me>("/admin/me"),
    // HU-SUB-25: si no se pudo saber el mínimo, el diálogo no avisa (mejor callar que inventar una cifra).
    apiFetch<MinimoPagoEnLineaOut>("/pack/commerce/pago-en-linea/minimo"),
    getBusinessCurrency(),
  ]);
  const puedeEscribir = me.ok && puedeAdministrar(me.data);
  const minimo = minimoRes.ok ? minimoRes.data : null;
  const header = {
    title: t("Plans"),
    helpSection: "subscriptions",
    actions: puedeEscribir ? <PlanDialog minimo={minimo} moneda={moneda} /> : undefined,
  };
  if (!res.ok) {
    return (
      <ListPage header={header}>
        <PestanasDePlanes actual="planes" />
        <ErrorDeCarga titulo={t("We couldn't load the plans")} detalle={res.error} />
      </ListPage>
    );
  }
  const planes = res.data;
  const elegido = puedeEscribir && sp.plan ? planes.find((p) => p.id === sp.plan) : undefined;
  const editarHref = (p: PlanOut) => `/subscriptions/plans?plan=${p.id}`;

  const columns: Column<PlanOut>[] = [
    {
      key: "plan",
      header: "Plan",
      cell: (p) => (
        <div className="flex min-w-0 flex-col">
          <span className="font-medium text-headline">{p.nombre}</span>
          {p.descripcion && <span className="text-xs text-text-soft">{p.descripcion}</span>}
        </div>
      ),
    },
    { key: "precio", header: t("Price"), cell: (p) => <span className="whitespace-nowrap tabular-nums">{precioEnPalabras(p)}</span> },
    { key: "prueba", header: t("Test"), cell: (p) => textoDePrueba(p) },
    {
      key: "estado",
      header: t("Status"),
      cell: (p) => (
        <span className="whitespace-nowrap">
          <StatusBadge value={estadoDelPlan(p)} map={PLAN_ESTADO} />
        </span>
      ),
    },
    ...(puedeEscribir
      ? [
          {
            key: "acciones",
            header: <span className="sr-only">{t("Actions")}</span>,
            align: "right" as const,
            cell: (p: PlanOut) => (
              <div className="relative z-10 flex justify-end">
                <AccionesDePlan plan={p} />
              </div>
            ),
          },
        ]
      : []),
  ];

  return (
    <ListPage header={header}>
      <PestanasDePlanes actual="planes" />
      <TablaResponsiva
        etiqueta={t("Subscription plans")}
        columns={columns}
        rows={planes}
        getRowKey={(p) => p.id}
        getRowHref={puedeEscribir ? editarHref : undefined}
        getRowLabel={(p) => t("Edit {nombre}", { nombre: p.nombre })}
        scrollAlAbrir={false}
        filaCelular={(p) => ({
          titulo: p.nombre,
          detalle: p.trial_dias > 0 ? p.activo ? t("{precioEnPalabras} · {textoDePrueba} trial", { precioEnPalabras: precioEnPalabras(p), textoDePrueba: textoDePrueba(p) }) : t("{precioEnPalabras} · {textoDePrueba} trial · not offered", { precioEnPalabras: precioEnPalabras(p), textoDePrueba: textoDePrueba(p) }) : p.activo ? t("{precioEnPalabras} · no trial", { precioEnPalabras: precioEnPalabras(p) }) : t("{precioEnPalabras} · no trial · not offered", { precioEnPalabras: precioEnPalabras(p) }),
          accion: puedeEscribir ? <AccionesDePlan plan={p} /> : undefined,
          href: puedeEscribir ? editarHref(p) : undefined,
        })}
        emptyTitle={t("You don't have any plans yet")}
        emptyDescription={
          puedeEscribir
            ? t("Create the first one so the agent can sign customers up.")
            : t("Whoever manages the business can create the first one.")
        }
        emptyAction={puedeEscribir ? <PlanDialog minimo={minimo} moneda={moneda} /> : undefined}
        caption={t("Subscription plans")}
      />
      {elegido && <EditorDePlan plan={elegido} minimo={minimo} moneda={moneda} />}
    </ListPage>
  );
}
