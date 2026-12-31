"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, History, MessageSquare, MessageSquareX } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { EstadoDeError } from "@/components/ui/estado-de-error";
import type {
  ConversationConnection,
  ConversationDetail,
  ConversationSummary,
} from "@/lib/api/types";
import { useBandejaEnVivo } from "@/lib/conversaciones/en-vivo";
import { RUTA_MEJORAR_PLAN, TEXTO_MEJORAR_PLAN } from "@/lib/plan-limite";
import { useVistos } from "@/lib/conversaciones/use-vistos";
import { cn } from "@/lib/utils";

import { ChatAbierto } from "./chat-abierto";
import { ConversationFilters } from "./conversation-filters";
import { ListaDeChats } from "./lista-de-chats";
import { t } from "@/lib/i18n";

/**
 * Bandeja estilo WhatsApp Web (HU-UX-15): la lista a la izquierda y el chat elegido
 * (`?c=<id>`) a la derecha. En el celular se ve una columna a la vez. La lista y el hilo
 * tienen su propio scroll; la página no crece.
 */
export function Bandeja({
  chats: iniciales,
  query,
  detalle,
  pagina,
  total,
  hayMas,
  filtros,
  connections,
  errorDeChat,
  miCorreo,
}: {
  chats: ConversationSummary[];
  /** Filtros de la página (sin `c`), los mismos que repite el polling de la lista. */
  query: string;
  detalle: ConversationDetail | null;
  pagina: number;
  total: number;
  hayMas: boolean;
  filtros: { q?: string; status?: string; connectionId?: string };
  connections: ConversationConnection[];
  /**
   * El chat pedido (`?c=`) no se pudo abrir: `detalle` es el error técnico, si lo hay. `mejorarPlan`: lo
   * resuelve el plan (la conversación es más vieja que su historial, HU-BILL-25) y se ofrece mejorarlo.
   */
  errorDeChat?: { titulo: string; descripcion: string; detalle?: string; mejorarPlan?: boolean } | null;
  miCorreo?: string;
}) {
  const router = useRouter();
  const {
    chats,
    total: totalEnVivo,
    hayMas: hayMasEnVivo,
    cargandoMas,
    error: errorDeCarga,
    cargarMas,
  } = useBandejaEnVivo(query, iniciales, { page: pagina, total, has_more: hayMas });
  const { marcar, visto } = useVistos();
  const seleccion = detalle?.id ?? null;
  const panelAbierto = seleccion != null || errorDeChat != null;

  const hrefDe = (id: string) => {
    const qs = new URLSearchParams(query);
    qs.set("c", id);
    return `/conversations?${qs}`;
  };
  const hrefVolver = query ? `/conversations?${query}` : "/conversations";

  // Si el chat abierto cambió de estado por fuera (el agente escaló, otra persona lo tomó o
  // lo devolvió), la lista lo trae primero: se refresca el detalle del servidor.
  const enLista = seleccion ? chats.find((c) => c.id === seleccion) : undefined;
  const cambioDeEstado =
    detalle != null &&
    enLista != null &&
    (enLista.status !== detalle.status || enLista.bot_paused !== detalle.bot_paused);
  useEffect(() => {
    if (cambioDeEstado) router.refresh();
  }, [cambioDeEstado, router]);

  // Al abrir (y mientras siga abierto, si llega actividad nueva) el chat queda visto: la
  // píldora del conteo desaparece en este dispositivo.
  const actividadAbierta =
    enLista?.last_message_at ??
    detalle?.last_message_at ??
    enLista?.started_at ??
    detalle?.started_at ??
    null;
  useEffect(() => {
    if (detalle && actividadAbierta) marcar(detalle.id, actividadAbierta);
  }, [detalle, actividadAbierta, marcar]);

  return (
    <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)] overflow-hidden rounded-lg border border-border-soft bg-surface shadow-elev-1 lg:grid-cols-[22rem_minmax(0,1fr)]">
      <nav
        aria-label={t("Conversation list")}
        className={cn(
          "flex min-h-0 min-w-0 flex-col border-border-soft lg:border-r",
          panelAbierto && "hidden lg:flex",
        )}
      >
        <div className="shrink-0 border-b border-border-soft p-3">
          <ConversationFilters
            key={query}
            q={filtros.q}
            status={filtros.status}
            connectionId={filtros.connectionId}
            connections={connections}
            total={totalEnVivo}
          />
        </div>
        <div className="min-h-0 flex-1">
          <ListaDeChats
            key={query}
            chats={chats}
            seleccion={seleccion}
            hrefDe={hrefDe}
            visto={visto}
            hayMas={hayMasEnVivo}
            cargandoMas={cargandoMas}
            errorCarga={errorDeCarga}
            cargarMas={cargarMas}
          />
        </div>
      </nav>
      <section
        aria-label={t("Conversation")}
        className={cn(
          "min-h-0 min-w-0",
          seleccion ? "flex flex-col" : panelAbierto ? "flex items-center justify-center" : "hidden lg:flex lg:items-center lg:justify-center",
        )}
      >
        {detalle ? (
          <ChatAbierto key={detalle.id} detalle={detalle} query={query} hrefVolver={hrefVolver} miCorreo={miCorreo} />
        ) : errorDeChat ? (
          <EstadoDeError
            tono="neutro"
            icono={
              errorDeChat.mejorarPlan ? <History aria-hidden className="h-5 w-5" /> : <MessageSquareX aria-hidden className="h-5 w-5" />
            }
            titulo={errorDeChat.titulo}
            descripcion={errorDeChat.descripcion}
            detalle={errorDeChat.detalle}
            accion={
              <div className="flex flex-wrap justify-center gap-2">
                {errorDeChat.mejorarPlan && (
                  <Button asChild variant="accent">
                    <Link href={RUTA_MEJORAR_PLAN}>{TEXTO_MEJORAR_PLAN()}</Link>
                  </Button>
                )}
                <Button asChild variant="outline" className="lg:hidden">
                  <Link href={hrefVolver} scroll={false}>
                    <ArrowLeft aria-hidden className="h-4 w-4" />
                    {t("Back to the inbox")}
                  </Link>
                </Button>
              </div>
            }
          />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-3 px-8 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-2 text-text-soft">
              <MessageSquare aria-hidden className="h-5 w-5" />
            </span>
            <p className="font-display text-sh-block text-headline">{t("Choose a conversation")}</p>
            <p className="max-w-sm text-sm text-text-soft">
              {t("New messages arrive on their own and the count clears when you open the chat.")}
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
