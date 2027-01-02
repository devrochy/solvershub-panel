import Link from "next/link";

import { MenuPausar } from "@/app/(app)/connections/_components/pausar-conexion";
import { TarjetaDeConexion } from "@/app/(app)/connections/_components/tarjeta-de-conexion";
import { ChannelIcon } from "@/components/domain/channel-icon";
import { TablaResponsiva } from "@/components/domain/tabla-responsiva";
import { Badge } from "@/components/ui/badge";
import { type Column } from "@/components/ui/data-table";
import type { ConnectionsConsole } from "@/lib/api/types";
import { estadoDeConexion, iconoDeConexion, necesitaAtencion, rutaDeFicha, subtituloDeFicha, tipoDeFicha } from "@/lib/conexion-ficha";
import {
  actividadDeLaSemana,
  agentesDeLaConexion,
  puedePausar,
  textoConfirmarPausa,
  type ConexionConsola,
} from "@/lib/conexiones";
import { localeTag, t, tr } from "@/lib/i18n";

/**
 * Lista de conexiones (HU-AOS-23, rediseñada en CON-03): un solo estado, quién atiende y lo de la
 * semana, en tabla o en cuadrícula de tarjetas (CON-21). Cada fila o tarjeta abre la ficha, donde
 * están Pausar y el resto de acciones. Arriba, lo que pide atención. Los datos técnicos del negocio
 * (webhook, enrutamiento y consistencia) solo los ve la plataforma. Recibe los datos; no hace fetch.
 */
export function ConsolaConexiones({
  consola,
  webhookUrl,
  esPlataforma = false,
  vista = "lista",
}: {
  consola: ConnectionsConsole;
  webhookUrl: string | null;
  esPlataforma?: boolean;
  vista?: "lista" | "cuadricula";
}) {
  const atencion = consola.items.filter(necesitaAtencion);
  const menu = (c: ConexionConsola) =>
    puedePausar(c, consola.can_edit) ? (
      <MenuPausar
        nombre={c.label}
        id={c.meta_connection_id ?? c.id}
        tipo={c.meta_connection_id ? "meta_connection" : "channel"}
        pausada={c.health === "paused"}
        textoConfirmacion={textoConfirmarPausa(c)}
      />
    ) : null;

  const columns: Column<ConexionConsola>[] = [
    {
      key: "conexion",
      header: t("Connection"),
      cell: (c) => (
        <div className="flex min-w-0 items-center gap-3">
          <ChannelIcon id={iconoDeConexion(c)} />
          <div className="flex min-w-0 flex-col">
            <span className="truncate font-medium text-headline">{c.label}</span>
            <span className="truncate text-xs text-text-soft">{subtituloDeFicha(c, tipoDeFicha(c))}</span>
          </div>
        </div>
      ),
    },
    {
      key: "estado",
      header: t("Status"),
      cell: (c) => {
        const estado = estadoDeConexion(c);
        return <Badge variant={estado.tono}>{estado.label}</Badge>;
      },
    },
    { key: "agentes", header: t("Agents"), cell: (c) => <span className="text-body">{agentesDeLaConexion(c)}</span> },
    {
      key: "semana",
      header: t("Last 7 days"),
      align: "right",
      className: "max-lg:hidden",
      cell: (c) => <span className="whitespace-nowrap text-body">{c.conversational ? actividadDeLaSemana(c.usage_7d) : "—"}</span>,
    },
    {
      key: "acciones",
      header: <span className="sr-only">{t("Actions")}</span>,
      align: "right",
      className: "w-10",
      cell: (c) => <div className="relative z-10 w-fit">{menu(c)}</div>,
    },
  ];

  return (
    <section aria-labelledby="consola-titulo" className="flex flex-col gap-4">
      <h2 id="consola-titulo" className="sr-only">
        {t("Your connections")}
      </h2>

      {atencion.map((c) => (
        <Link
          key={c.id}
          href={`${rutaDeFicha(c)}`}
          className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-md border border-status-warning-border bg-status-warning-bg px-4 py-3 text-sm text-headline transition-colors hover:bg-hover"
        >
          <span>
            {c.health === "error" ? tr("<0>{label}</0> isn't working", { label: c.label }, [(dentro) => <strong className="font-semibold">{dentro}</strong>]) : tr("<0>{label}</0> has a notice from Meta", { label: c.label }, [(dentro) => <strong className="font-semibold">{dentro}</strong>])}
          </span>
          <span className="font-medium text-link">{t("Check ›")}</span>
        </Link>
      ))}

      {consola.unassigned_agents.length > 0 && (
        <Link
          href="/agents"
          className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-md border border-status-warning-border bg-status-warning-bg px-4 py-3 text-sm text-headline transition-colors hover:bg-hover"
        >
          <span>
            {consola.unassigned_agents.length === 1 ? t("One published agent isn't serving on any connection: {unassigned_agents}.", { unassigned_agents: consola.unassigned_agents.map((a) => a.name).join(", ") }) : t("{length} published agents aren't serving on any connection: {unassigned_agents}.", { length: consola.unassigned_agents.length, unassigned_agents: consola.unassigned_agents.map((a) => a.name).join(", ") })}
          </span>
          <span className="font-medium text-link">{t("Assign ›")}</span>
        </Link>
      )}

      {esPlataforma && (
        <dl className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-lg border border-border-soft bg-surface px-4 py-3 text-xs text-body">
          {webhookUrl && (
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <dt className="font-medium text-headline">{t("Business webhook")}</dt>
              <dd className="min-w-0">
                <code className="break-all rounded bg-bg-deep px-2 py-0.5 font-mono text-link">{webhookUrl}</code>
              </dd>
            </div>
          )}
          {consola.consistency && (
            <div className="flex items-center gap-2">
              <dt className="font-medium text-headline">{t("Consistency")}</dt>
              <dd>
                <Badge variant="accent">
                  {t("{pass_k} in {k} attempts", { pass_k: consola.consistency.pass_k.toLocaleString(localeTag(), { maximumFractionDigits: 2 }), k: consola.consistency.k })}
                </Badge>
              </dd>
            </div>
          )}
        </dl>
      )}

      {vista === "cuadricula" && consola.items.length > 0 ? (
        <ul aria-label={t("Business connections")} className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {consola.items.map((c) => (
            <li key={c.id} className="flex">
              <TarjetaDeConexion conexion={c} accion={menu(c)} />
            </li>
          ))}
        </ul>
      ) : (
        <TablaResponsiva
          etiqueta={t("Business connections")}
          columns={columns}
          rows={consola.items}
          getRowKey={(c) => c.id}
          getRowHref={rutaDeFicha}
          getRowLabel={(c) => t("Open {label}", { label: c.label })}
          emptyTitle={t("Connect your first channel")}
          emptyDescription={t("Your agent starts serving once it has a way to talk with your customers.")}
          filaCelular={(c) => {
            const estado = estadoDeConexion(c);
            return {
              inicio: <ChannelIcon id={iconoDeConexion(c)} />,
              titulo: c.label,
              detalle: c.conversational ? `${estado.label} · ${agentesDeLaConexion(c)}` : t("{label} · Integration", { label: estado.label }),
              href: rutaDeFicha(c),
              accion: menu(c),
            };
          }}
        />
      )}
    </section>
  );
}
