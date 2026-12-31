import { Bandeja } from "@/app/(app)/conversations/_components/bandeja";
import { FichaCliente } from "@/components/domain/cliente/ficha-cliente";
import { ExportarConversaciones } from "@/components/domain/exportar-conversaciones";
import { BotonReintentar, EstadoDeError } from "@/components/ui/estado-de-error";
import { PageHeader } from "@/components/ui/page-header";
import { apiFetch } from "@/lib/api/server";
import type { ConversationConnection, ConversationDetail, ConversationPage, LeadDetail, Me, PlanResponse } from "@/lib/api/types";
import { esPropietarioOPlataforma } from "@/lib/clientes";
import { avisoDeHistorial, funcionesDelPlanActual, incluyeExportar } from "@/lib/plan-limite";
import { cn } from "@/lib/utils";
import { localized, t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Conversations") };
}

const CABECERA = localized(() => ({
  title: t("Conversations"),
  description: t("Serve your customers live: messages arrive on their own."),
  helpSection: "conversations",
  densidad: "compacta",
} as const));

type Filtros = {
  q?: string;
  status?: string;
  connection_id?: string;
  page?: string;
  c?: string;
  cliente?: string;
  agente?: string;
  editar?: string;
};

export default async function ConversationsPage({ searchParams }: { searchParams: Promise<Filtros> }) {
  const sp = await searchParams;
  const qs = new URLSearchParams();
  if (sp.q) qs.set("q", sp.q);
  if (sp.status) qs.set("status", sp.status);
  if (sp.connection_id) qs.set("connection_id", sp.connection_id);
  if (sp.page) qs.set("page", sp.page);

  const [res, conexiones, detalle, ficha, me, plan] = await Promise.all([
    apiFetch<ConversationPage>(`/admin/conversations${qs.size ? `?${qs.toString()}` : ""}`),
    apiFetch<ConversationConnection[]>("/admin/conversations/connections"),
    sp.c ? apiFetch<ConversationDetail>(`/admin/conversations/${encodeURIComponent(sp.c)}`) : null,
    sp.cliente ? apiFetch<LeadDetail>(`/admin/leads/${encodeURIComponent(sp.cliente)}`) : null,
    // Para el «La atiendes tú» del aviso y para decidir si la ficha ofrece retirar los datos del
    // cliente; el servidor lo exige igual.
    apiFetch<Me>("/admin/me"),
    // «Exportar conversaciones» solo con `features.exportar` (HU-BILL-25); sin la sección Plan no se muestra.
    apiFetch<PlanResponse>("/admin/plan"),
  ]);
  const exportar = <ExportarConversaciones incluido={incluyeExportar(funcionesDelPlanActual(plan.ok ? plan.data : null))} />;
  if (!res.ok) {
    return (
      <div data-ancho-completo className="flex min-h-0 flex-1 flex-col gap-4">
        <PageHeader {...CABECERA} actions={exportar} className="shrink-0" />
        <div className="flex min-h-0 flex-1 rounded-lg border border-border-soft bg-surface">
          <EstadoDeError
            className="flex-1"
            titulo={t("We couldn't load the conversations")}
            descripcion={t("Check your connection and try again. If it keeps happening, let us know.")}
            detalle={res.error}
            accion={<BotonReintentar />}
          />
        </div>
      </div>
    );
  }
  const { items, page, has_more, total } = res.data;

  // La ficha se abre sobre la misma sección: conserva el chat (`c`) y los filtros.
  const qsFicha = new URLSearchParams(qs);
  if (sp.c) qsFicha.set("c", sp.c);
  const hrefBase = `/conversations${qsFicha.size ? `?${qsFicha.toString()}` : ""}`;

  // HU-BILL-25: una conversación más vieja que el historial del plan responde 409; nada se borró.
  const fueraDelHistorial = detalle && !detalle.ok ? avisoDeHistorial(detalle) : null;
  const errorDeChat =
    detalle && !detalle.ok
      ? fueraDelHistorial
        ? { ...fueraDelHistorial, mejorarPlan: true }
        : detalle.status === 404
        ? {
            titulo: t("That conversation doesn't exist or belongs to another business."),
            descripcion: t("The link may be old. Choose another conversation from the list."),
          }
        : {
            titulo: t("We couldn't open the conversation"),
            descripcion: t("Try again or choose another one from the list."),
            detalle: detalle.error,
          }
      : null;

  return (
    <div data-ancho-completo className="flex min-h-0 flex-1 flex-col gap-4">
      {/* En el celular, con un chat abierto, el chat ocupa la pantalla y trae su «Volver». */}
      <PageHeader {...CABECERA} actions={exportar} className={cn("shrink-0", sp.c && "max-lg:hidden")} />

      <Bandeja
        errorDeChat={errorDeChat}
        miCorreo={me.ok ? me.data.email : undefined}
        chats={items}
        query={qs.toString()}
        detalle={detalle?.ok ? detalle.data : null}
        pagina={page}
        total={total}
        hayMas={has_more}
        filtros={{ q: sp.q, status: sp.status, connectionId: sp.connection_id }}
        connections={conexiones.ok ? conexiones.data : []}
      />

      {ficha?.ok && (
        <FichaCliente
          key={`${ficha.data.id}-${sp.agente ?? "general"}-${sp.editar ?? ""}`}
          detalle={ficha.data}
          closeHref={hrefBase}
          agenteInicial={sp.agente}
          editarInicial={sp.editar === "1"}
          hrefBase={hrefBase}
          esPropietario={me.ok ? esPropietarioOPlataforma(me.data) : false}
        />
      )}
      {ficha && !ficha.ok && (
        <EstadoDeError forma="en-linea" titulo={t("We couldn't open the customer profile")} detalle={ficha.error} />
      )}
    </div>
  );
}
