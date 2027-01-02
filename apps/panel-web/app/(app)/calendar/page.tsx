import { CambiarNegocioAviso } from "@/app/(app)/calendar/_components/cambiar-negocio";
import { AvisoGoogle } from "@/components/domain/aviso-google";
import { DatosDePruebaDelModulo } from "@/components/domain/datos-de-prueba-modulo";
import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { EmptyState } from "@/components/ui/empty-state";
import { BotonAjustesModulo } from "@/components/domain/boton-ajustes-modulo";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/api/server";
import type { EstadoDatosDePruebaModulo, ListaDeAgendas, Me } from "@/lib/api/types";
import type { LeyendaAgenda } from "@/lib/calendario/agenda";
import { negocioPedidoDistinto } from "@/lib/negocio-pedido";
import Link from "next/link";

import { AgendaVista } from "./_components/agenda-vista";
import type { DatosAjustes } from "./_components/ajustes-sheet";
import type { Responsable } from "./_components/type-actions";
import type { Tipo } from "./_components/types";
import { t as texto } from "@/lib/i18n";

export function generateMetadata() {
  return { title: texto("Scheduling") };
}

type Status = { timezone: string };
type TipoApi = Tipo & { description: string; duration_minutes: number; responsable_admin_id?: string | null; enlace_reunion?: string | null };

/**
 * Agenda en una sola vista (HU-CAL-08, rediseñada en AGE-00A): las citas de hoy, el calendario
 * con las de todas las agendas y un cajón de ajustes (tipos de cita, horario y agendas). La cuenta
 * de Google de cada agenda se administra en la ficha de su conexión.
 */
export default async function AgendaPage({
  searchParams,
}: {
  // `tenant`: la app abre `/calendario?tenant=<id>` con el negocio en el que está el dueño.
  searchParams: Promise<{ google?: string; tenant?: string; ajustes?: string }>;
}) {
  const { google, tenant, ajustes } = await searchParams;
  const [statusRes, meRes, tiposRes, agendasRes, colaboradoresRes, configRes, datosPruebaRes] =
    await Promise.all([
      apiFetch<Status>("/pack/calendar/status"),
      apiFetch<Me>("/admin/me"),
      apiFetch<TipoApi[]>("/pack/calendar/types"),
      apiFetch<ListaDeAgendas>("/pack/calendar/calendars"),
      apiFetch<{ id: string; email: string; active: boolean }[]>("/admin/collaborators"),
      apiFetch<{ values: Record<string, unknown> }>("/admin/plugins/pack_calendar/config"),
      apiFetch<EstadoDatosDePruebaModulo>("/admin/datos-de-prueba/agenda"),
    ]);
  const me = meRes.ok ? meRes.data : null;
  const activo = me?.tenant ?? null;
  const negocioPedido = negocioPedidoDistinto(tenant, activo?.id);

  // `/status` pide la sección de conexión; las agendas (y la zona horaria de cada una) solo la de citas.
  if (!agendasRes.ok) {
    return (
      <div className="flex flex-col gap-4">
        <AvisoGoogle codigo={google} />
        <PageHeader
          title={texto("Scheduling")}
          description={texto("Your business's appointments and who handles them.")}
          helpSection="agenda"
          actions={<BotonAjustesModulo pack="pack_calendar" modulo={texto("Scheduling")} />}
        />
        {agendasRes.status === 403 ? (
          <EmptyState
            title={texto("You don't have access to the Schedule yet")}
            description={texto("Ask a business owner for the Schedule permission.")}
          />
        ) : (
          <ErrorDeCarga titulo={texto("Couldn't load the Schedule")} detalle={agendasRes.error} />
        )}
      </div>
    );
  }

  const permisos = me?.permissions ?? {};
  const tipos = tiposRes.ok ? tiposRes.data : null;
  const lista = agendasRes.data;
  const leyenda: LeyendaAgenda[] = lista.calendars.map((a) => ({
    id: a.id,
    name: a.name,
    color: a.color,
    is_default: a.is_default,
    active: a.active,
    disponible: a.connected,
  }));
  const datosAjustes: DatosAjustes = {
    tipos,
    responsables: colaboradoresRes.ok
      ? colaboradoresRes.data.filter((c) => c.active).map((c): Responsable => ({ id: c.id, email: c.email }))
      : [],
    horario: configRes.ok ? String(configRes.data.values?.business_hours ?? "") : null,
    agendas: lista,
    puedeEditarAgendas: permisos["pack_calendar:configuracion"] === "write",
    otroNegocio: Boolean(negocioPedido),
  };
  const sinAgendas = lista.calendars.length === 0;
  const zona = (statusRes.ok ? statusRes.data.timezone : "") || lista.calendars[0]?.timezone || "America/Bogota";

  return (
    <div className="flex flex-col gap-4">
      <AvisoGoogle codigo={google} />
      {negocioPedido && <CambiarNegocioAviso tenantId={negocioPedido} actual={activo?.name ?? null} />}

      <AgendaVista
        tenantId={activo?.id ?? "negocio"}
        tipos={(tipos ?? []).filter((t) => t.active !== false)}
        timezone={zona}
        agendas={leyenda}
        multiActivo={lista.multi_activo}
        ajustes={datosAjustes}
        seccionInicial={ajustes ?? null}
        puedeCrear={permisos["pack_calendar:citas"] === "write"}
        avisos={
          <>
            {datosPruebaRes.ok && <DatosDePruebaDelModulo modulo="agenda" estado={datosPruebaRes.data} />}
            {sinAgendas && (
              <EmptyState
                title={texto("No calendars yet")}
                description={texto("Create the business calendar or connect a Google Calendar, and your agent starts booking on WhatsApp.")}
                action={
                  <Button asChild variant="outline">
                    <Link href="/calendar?ajustes=agendas">{texto("Create the calendar")}</Link>
                  </Button>
                }
              />
            )}
          </>
        }
      />
    </div>
  );
}
