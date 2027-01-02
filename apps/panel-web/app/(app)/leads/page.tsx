import { BotonReintentar, EstadoDeError } from "@/components/ui/estado-de-error";
import { AccionesDeClientes } from "@/app/(app)/leads/_components/acciones-de-clientes";
import { ClientesDeModulo } from "@/components/domain/clientes-de-modulo";
import { FichaCliente } from "@/components/domain/cliente/ficha-cliente";
import { apiFetch } from "@/lib/api/server";
import type { CaptarLeadsConfigResponse, LeadDetail, Me } from "@/lib/api/types";
import {
  esPropietarioOPlataforma,
  hrefListaClientes,
  puedeEditarClientes,
  type FiltrosClientes,
} from "@/lib/clientes";
import { t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Customers") };
}

/**
 * Clientes (rediseño 2026-11): una sola sección. La lista y el embudo son vistas de la misma página; «Leads» dejó de
 * ser una pestaña aparte y ahora es el filtro «Con datos» + la vista «Embudo». La ficha se abre encima de la lista y
 * conserva la vista y los filtros.
 */
export default async function ClientesPage({ searchParams }: { searchParams: Promise<FiltrosClientes> }) {
  const sp = await searchParams;
  const [ficha, me, captacion] = await Promise.all([
    sp.cliente ? apiFetch<LeadDetail>(`/admin/leads/${encodeURIComponent(sp.cliente)}`) : null,
    apiFetch<Me>("/admin/me"),
    apiFetch<CaptarLeadsConfigResponse>("/admin/captar-leads/config"),
  ]);

  const hrefLista = hrefListaClientes(sp);
  const puedeEditar = me.ok ? puedeEditarClientes(me.data) : false;
  const captacionActiva = Boolean(
    captacion.ok && (captacion.data.values as Record<string, unknown>).lead_intake_enabled,
  );

  const fichaNode = ficha ? (
    ficha.ok ? (
      <FichaCliente
        key={`${ficha.data.id}-${sp.agente ?? "general"}-${sp.editar ?? ""}`}
        detalle={ficha.data}
        closeHref={hrefLista}
        agenteInicial={sp.agente}
        editarInicial={sp.editar === "1"}
        hrefBase={hrefLista}
        puedeEditar={puedeEditar}
        esPropietario={me.ok ? esPropietarioOPlataforma(me.data) : false}
      />
    ) : (
      <EstadoDeError
        forma="en-linea"
        titulo={t("We couldn't open the profile")}
        descripcion={t("Try again or choose another customer from the list.")}
        detalle={ficha.error}
        accion={<BotonReintentar />}
      />
    )
  ) : null;

  return (
    <ClientesDeModulo
      basePath="/leads"
      titulo={t("Customers")}
      descripcion={t("The people who wrote to your agent or came through your form. See the full list or the lead funnel, and open a profile to correct their details or pause the agent just for them.")}
      sp={sp}
      helpSection="leads"
      vacioDescripcion={t("When your agent serves its first customer, they'll appear here. You can also create them manually or import a list.")}
      operable={{
        etapa: "estado_lead",
        filtros: ["origen", "clasificacion", "motivo_perdida", "valor"],
        motivoDePerdida: "motivo_perdida",
        valor: "valor",
        pluginDeEtapa: "leads",
        seguimiento: "seguimiento",
        conDatos: "lead_datos",
      }}
      directorio
      columnasDe="leads"
      columnasOcultas={["estado_lead", "seguimiento_nota", "puntaje", "motivo_perdida", "interes", "origen", "negocio", "valor_estimado"]}
      sesion={me.ok ? me.data : null}
      headerActions={
        puedeEditar ? (
          <AccionesDeClientes
            captacionDisponible={captacion.ok}
            captacionActiva={captacionActiva}
            captacionConfigurada={Boolean(captacion.ok && captacion.data.configured)}
          />
        ) : undefined
      }
      ficha={fichaNode}
      etiquetaDeLista={t("Customers")}
    />
  );
}
