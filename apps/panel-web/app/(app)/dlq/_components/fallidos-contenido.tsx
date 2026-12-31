import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { TablaResponsiva } from "@/components/domain/tabla-responsiva";
import type { Column } from "@/components/ui/data-table";
import { apiFetch, getBusinessTimezone } from "@/lib/api/server";
import { avisoEnPalabras, llegadaDe } from "@/lib/fallidos";
import { formatDateTime } from "@/lib/format";
import { RetryButton } from "./retry-button";
import { RetryDomainEventButton } from "./retry-domain-event-button";
import { quoted, t } from "@/lib/i18n";

export type DlqEntry = {
  entry_id: string;
  external_message_id: string;
  tenant_id: string;
  content: string;
};

type DomainEventEntry = {
  id: string;
  topic: string;
  attempts: number;
  last_error: string | null;
  created_at: string;
};

const llegada = (e: DlqEntry, timeZone: string) => {
  const fecha = llegadaDe(e.entry_id);
  return fecha ? formatDateTime(fecha, timeZone) : "";
};

export type FallidosRes = Awaited<ReturnType<typeof apiFetch<{ entries: DlqEntry[] }>>>;
export type AvisosRes = Awaited<ReturnType<typeof apiFetch<{ entries: DomainEventEntry[] }>>>;

/** Lo que se pide al backend: la página y el cajón de Configuración leen lo mismo. */
export function pedirFallidos() {
  return Promise.all([
    apiFetch<{ entries: DlqEntry[] }>("/admin/dlq"),
    apiFetch<{ entries: DomainEventEntry[] }>("/admin/domain-events"),
    getBusinessTimezone(),
  ]);
}

/**
 * Mensajes fallidos (CFG-08): lo que el asistente no pudo procesar tras sus reintentos, en palabras. Sin ids
 * de WhatsApp ni del negocio a la vista; los avisos del sistema (pagos, pedidos) con su nombre.
 * Sin cabecera: la pone la página o el cajón que lo muestra.
 */
export function FallidosContenido({ res, eventsRes, zona }: { res: FallidosRes; eventsRes: AvisosRes; zona: string }) {
  if (!res.ok) return <ErrorDeCarga titulo={t("We couldn't load the failed messages")} detalle={res.error} />;

  const columns: Column<DlqEntry>[] = [
    { key: "mensaje", header: t("Message"), cell: (e) => <span className="text-headline">{e.content ? quoted(e.content) : t("No text (audio, image or file)")}</span> },
    { key: "llego", header: t("Arrived"), cell: (e) => <span className="text-body">{llegada(e, zona)}</span> },
    { key: "acciones", header: <span className="sr-only">{t("Actions")}</span>, align: "right", cell: (e) => <RetryButton entryId={e.entry_id} que={t("the message “{content}”", { content: e.content.slice(0, 40) })} /> },
  ];

  const eventColumns: Column<DomainEventEntry>[] = [
    { key: "aviso", header: t("Warning"), cell: (e) => <span className="text-headline">{avisoEnPalabras(e.topic)}</span> },
    { key: "cuando", header: t("When"), cell: (e) => <span className="text-body">{formatDateTime(e.created_at, zona)}</span> },
    { key: "intentos", header: t("Attempts"), cell: (e) => <span className="text-body tabular-nums">{e.attempts}</span> },
    { key: "error", header: t("What happened"), cell: (e) => <span className="text-xs text-text-soft">{e.last_error || t("No details")}</span> },
    { key: "acciones", header: <span className="sr-only">{t("Actions")}</span>, align: "right", cell: (e) => <RetryDomainEventButton eventId={e.id} que={t("the {avisoEnPalabras} notification", { avisoEnPalabras: avisoEnPalabras(e.topic) })} /> },
  ];

  return (
    <div className="flex flex-col gap-8">
      <TablaResponsiva
        etiqueta={t("Customer messages")}
        caption={t("Customer messages that weren't processed")}
        columns={columns}
        rows={res.data.entries}
        getRowKey={(e) => e.entry_id}
        emptyTitle={t("Everything arrived")}
        emptyDescription={t("No customer messages to retry.")}
        filaCelular={(e) => ({
          titulo: e.content ? quoted(e.content) : t("No text (audio, image or file)"),
          detalle: llegada(e, zona),
          accion: <RetryButton entryId={e.entry_id} que={t("the message “{content}”", { content: e.content.slice(0, 40) })} />,
        })}
      />

      <section className="flex flex-col gap-3" aria-labelledby="avisos-del-sistema">
        <div>
          <h2 id="avisos-del-sistema" className="font-display text-sh-block text-headline">
            {t("System notifications that didn't go out")}
          </h2>
          <p className="text-sm text-body">{t("Payments, orders or subscriptions that couldn't be recorded after several attempts.")}</p>
        </div>
        {eventsRes.ok ? (
          <TablaResponsiva
            etiqueta={t("System notifications")}
            caption={t("System notifications that didn't go out")}
            columns={eventColumns}
            rows={eventsRes.data.entries}
            getRowKey={(e) => e.id}
            emptyTitle={t("No pending notifications")}
            emptyDescription={t("When a notification runs out of attempts, it will appear here.")}
            filaCelular={(e) => ({
              titulo: avisoEnPalabras(e.topic),
              detalle: t("{dateTime} · {attempts} attempts", { dateTime: formatDateTime(e.created_at, zona), attempts: e.attempts }),
              accion: <RetryDomainEventButton eventId={e.id} que={t("the {avisoEnPalabras} notification", { avisoEnPalabras: avisoEnPalabras(e.topic) })} />,
            })}
          />
        ) : (
          <ErrorDeCarga titulo={t("We couldn't load the system notifications")} detalle={eventsRes.error} />
        )}
      </section>
    </div>
  );
}
