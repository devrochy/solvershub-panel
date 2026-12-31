import Link from "next/link";

import { TablaResponsiva } from "@/components/domain/tabla-responsiva";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Column } from "@/components/ui/data-table";
import { cuandoAtiende, type ConexionDelAgente } from "@/lib/agentes-ficha";
import { t } from "@/lib/i18n";

function Estado({ fila }: { fila: ConexionDelAgente }) {
  return fila.estado.tono === "neutral" ? (
    <Badge variant="neutral">{fila.estado.label}</Badge>
  ) : (
    <Badge variant={fila.estado.tono}>{fila.estado.label}</Badge>
  );
}

/**
 * Pestaña «Dónde atiende» de la ficha del agente (HU-UX-09, AGT-08): las conexiones donde está, de
 * la que atiende primero a las demás, y cada fila abre la ficha de la conexión. `asignarHref` lleva
 * al paso Publicar del editor (null si quien mira no puede editar).
 */
export function ConexionesDelAgente({
  filas,
  nombre,
  publicado,
  asignarHref,
  error,
  respaldo = [],
}: {
  filas: ConexionDelAgente[];
  nombre: string;
  publicado: boolean;
  asignarHref: string | null;
  /** La consola no respondió (p. ej. sin permiso de Conexiones): se dice y se listan las del resumen. */
  error?: string | null;
  respaldo?: { id: string; label: string }[];
}) {
  const asignar = asignarHref ? (
    <Button asChild variant={filas.length === 0 ? "accent" : "outline"}>
      <Link href={asignarHref}>{t("Assign to a connection")}</Link>
    </Button>
  ) : null;

  const columnas: Column<ConexionDelAgente>[] = [
    {
      key: "conexion",
      header: t("Connection"),
      cell: (f) => (
        <span className="flex flex-col">
          <span className="font-medium text-headline">{f.label}</span>
          <span className="text-xs text-text-soft">{f.tipo}</span>
        </span>
      ),
    },
    {
      key: "cuando",
      header: t("When it serves"),
      info: t("With several agents on one connection, the main one serves first and the Coordinator passes each one what falls under its topic."),
      cell: (f) => cuandoAtiende(f),
    },
    { key: "estado", header: t("Status"), cell: (f) => <Estado fila={f} /> },
  ];

  return (
    <section aria-labelledby="conexiones-agente-titulo" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="conexiones-agente-titulo" className="font-display text-sh-block text-headline">
          {t("Where {nombre} serves", { nombre })}
        </h2>
        {filas.length > 0 && asignar}
      </div>
      {error && (
        <p role="status" className="text-sm text-text-soft">
          {respaldo.length > 0 ? t("We couldn't see how it serves on each connection. These are the connections it's on:") : t("We couldn't see how it serves on each connection.")}
        </p>
      )}
      {error && respaldo.length > 0 && (
        <ul className="flex flex-col gap-1 text-sm" aria-label={t("{nombre}'s connections", { nombre })}>
          {respaldo.map((c) => (
            <li key={c.id}>
              <Link href={`/connections/${c.id}`} className="text-link hover:underline">
                {c.label}
              </Link>
            </li>
          ))}
        </ul>
      )}
      {filas.length === 0 && !(error && respaldo.length > 0) ? (
        <div
          role="status"
          className="flex flex-col gap-3 rounded-md border border-status-warning-border bg-status-warning-bg p-4 text-sm text-status-warning-fg"
        >
          <p>
            {publicado ? t("{nombre} is published but isn't on any connection, so it isn't serving anyone. A published agent needs at least one connection to serve your customers.", { nombre }) : t("{nombre} isn't on any connection yet. A published agent needs at least one connection to serve your customers.", { nombre })}
          </p>
          {asignar && <div>{asignar}</div>}
        </div>
      ) : (
        filas.length > 0 && (
          <TablaResponsiva
            etiqueta={t("Connections where {nombre} serves", { nombre })}
            columns={columnas}
            rows={filas}
            getRowKey={(f) => f.id}
            getRowHref={(f) => `/connections/${f.id}`}
            getRowLabel={(f) => t("Open the {label} connection", { label: f.label })}
            caption={t("Connections where {nombre} serves", { nombre })}
            filaCelular={(f) => ({
              titulo: f.label,
              detalle: `${f.tipo} · ${cuandoAtiende(f)}`,
              fin: <Estado fila={f} />,
              href: `/connections/${f.id}`,
            })}
          />
        )
      )}
    </section>
  );
}
