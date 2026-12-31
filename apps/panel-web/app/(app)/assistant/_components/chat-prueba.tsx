"use client";

import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { FormFeedback } from "@/components/ui/form-feedback";
import { Textarea } from "@/components/ui/textarea";
import type { PlaygroundMensaje } from "@/lib/api/types";
import { cn } from "@/lib/utils";
import {
  avisoDeToque,
  leerInteractivo,
  mensajeDeErrorPlayground,
  type AvisoDeToque,
} from "@/lib/playground-opciones";
import { playgroundOpcionesApi } from "@/lib/playground-opciones-cliente";
import { textoDelTurno as texto, useChatDePrueba, type TurnoDePrueba as Turno } from "@/lib/use-chat-de-prueba";

import { MensajeConBotones } from "./mensaje-con-botones";
import { ProbarPlantilla } from "./probar-plantilla";
import { t as i18nT } from "@/lib/i18n";

/** Mensajes de `/options` y `/tap` → turnos del chat (los que traen botones se pintan tocables). */
function turnosDe(mensajes: PlaygroundMensaje[]): Turno[] {
  return mensajes.map((m) => {
    const interactivo = leerInteractivo(m.interactive);
    return { role: "assistant", text: m.content, ...(interactivo ? { interactivo } : {}) };
  });
}

const TONO_AVISO: Record<AvisoDeToque["tono"], string> = {
  info: "border-status-info-border bg-status-info-bg text-status-info-fg",
  warning: "border-status-warning-border bg-status-warning-bg text-status-warning-fg",
  danger: "border-status-danger-border bg-status-danger-bg text-status-danger-fg",
};

/**
 * Chat de prueba del asistente: responde igual que con un cliente, sin enviar nada por el canal.
 *
 * Con `conexionId` la prueba corre por esa conexión (HU-AOS-57): así se prueba la versión activa del
 * agente publicado ahí, como en el asistente de primer uso. Con `agenteId` se prueba el BORRADOR de ese agente
 * sin publicarlo (HU-AOS-72): simulado, sin versión, release ni instancia; gana sobre `conexionId`. `sugerencias` son frases para empezar con un
 * toque y `alRecibirRespuesta` avisa cuando el agente contestó.
 *
 * Con `probarOpciones` suma «Probar plantilla con opciones» (SPEC-40, pista B2): envía una plantilla publicada a la
 * conversación de prueba, pinta sus botones y, al tocarlos, simula el toque con el mismo resolver de WhatsApp. Los
 * botones viven en este navegador: el historial del servidor solo trae la charla con el asistente.
 */
export function ChatPrueba({
  conexionId,
  agenteId,
  sugerencias,
  alRecibirRespuesta,
  probarOpciones,
}: {
  conexionId?: string;
  /** Borrador del agente que se prueba sin publicarlo (HU-AOS-72). */
  agenteId?: string;
  sugerencias?: string[];
  alRecibirRespuesta?: () => void;
  /** Muestra el selector de plantillas con opciones; `plantillaInicial` es la clave que viene del editor. */
  probarOpciones?: { plantillaInicial?: string };
} = {}) {
  const chat = useChatDePrueba({ agenteId, conexionId, alRecibirRespuesta });
  const { turnos, setTurnos } = chat;
  const status = { loading: chat.cargando, error: chat.error };
  const setStatus = chat.setEstado;
  const [texto_, setTexto] = useState("");
  const [aviso, setAviso] = useState<AvisoDeToque | null>(null);
  const [tocados, setTocados] = useState<ReadonlySet<string>>(new Set());
  const fin = useRef<HTMLDivElement>(null);

  // Baja solo la caja de mensajes: con `scrollIntoView` la página saltaba hasta el chat al abrir la
  // pestaña Probar de la ficha del agente y la cabecera y las pestañas quedaban fuera de la vista.
  useEffect(() => {
    const caja = fin.current?.parentElement;
    if (caja) caja.scrollTop = caja.scrollHeight;
  }, [turnos]);

  async function enviar(frase?: string) {
    const limpio = (frase ?? texto_).trim();
    if (!limpio) return;
    setTexto("");
    await chat.enviar(limpio);
  }

  async function enviarPlantilla(clave: string, nombre: string) {
    setStatus({ loading: true });
    setAviso(null);
    const res = await playgroundOpcionesApi.enviar(clave, conexionId);
    setStatus({ loading: false });
    if (!res.ok) {
      setAviso({ tono: "danger", texto: mensajeDeErrorPlayground(res) });
      return;
    }
    setTurnos((previos) => [...previos, ...turnosDe(res.data.mensajes)]);
    if (res.data.ya_enviado) setAviso({ tono: "info", texto: i18nT("That template was already in the chat.") });
    else if (res.data.via === "texto") {
      setAviso({
        tono: "warning",
        texto: i18nT("“{nombre}” went out as text with numbered options, without buttons: it doesn't fit in an interactive message. Check the limits in the editor.", { nombre }),
      });
    }
  }

  async function tocar(id: string, titulo: string) {
    setStatus({ loading: true });
    setAviso(null);
    setTocados((previos) => new Set(previos).add(id));
    setTurnos((previos) => [...previos, { role: "user", text: titulo }]);
    const res = await playgroundOpcionesApi.tocar(id, conexionId);
    setStatus({ loading: false });
    if (!res.ok) {
      // El toque no llegó a ejecutarse: el botón vuelve a poder tocarse y lo que "dijo" el cliente se retira.
      setTurnos((previos) => previos.slice(0, -1));
      setTocados((previos) => {
        const siguientes = new Set(previos);
        siguientes.delete(id);
        return siguientes;
      });
      setAviso({ tono: "danger", texto: mensajeDeErrorPlayground(res) });
      return;
    }
    setTurnos((previos) => [...previos, ...turnosDe(res.data.mensajes)]);
    setAviso(avisoDeToque(res.data.outcome, res.data.mensajes.length));
  }

  async function reiniciar() {
    if (!(await chat.reiniciar())) return;
    setAviso(null);
    setTocados(new Set());
  }

  return (
    <div className="flex flex-col gap-4">
      {probarOpciones && (
        <ProbarPlantilla inicial={probarOpciones.plantillaInicial} ocupado={!!status.loading} onEnviar={(c, n) => void enviarPlantilla(c, n)} />
      )}
      <Card>
        <CardContent className="flex max-h-[60vh] min-h-72 flex-col gap-3 overflow-y-auto pt-5">
          {turnos.length === 0 ? (
            <p className="text-sm text-text-soft">
              {i18nT("Type a message as a customer would. It replies just like on WhatsApp, but nothing is sent through any channel.")}
            </p>
          ) : (
            turnos.map((t, i) => (
              <div
                key={`${i}-${texto(t).slice(0, 12)}`}
                className={`flex ${t.role === "user" ? "justify-end" : "justify-start"}`}
              >
                {t.interactivo ? (
                  <MensajeConBotones
                    interactivo={t.interactivo}
                    tocados={tocados}
                    ocupado={!!status.loading}
                    onTocar={(id, titulo) => void tocar(id, titulo)}
                  />
                ) : (
                  <div
                    className={`max-w-[80%] rounded-lg px-3 py-2 text-sm whitespace-pre-wrap ${
                      t.role === "user"
                        ? "bg-action text-white"
                        : "border border-border-soft bg-surface text-body"
                    }`}
                  >
                    {texto(t)}
                    {t.simulado && (
                      <span className="mt-2 block text-sh-caption text-text-soft" role="status">
                        {i18nT("Simulated action: no real data was created or changed.")}
                      </span>
                    )}
                  </div>
                )}
              </div>
            ))
          )}
          <div ref={fin} />
        </CardContent>
      </Card>

      {aviso && (
        <p
          role={aviso.tono === "info" ? "status" : "alert"}
          className={cn("rounded-md border p-3 text-sm", TONO_AVISO[aviso.tono])}
        >
          {aviso.texto}
        </p>
      )}

      <div className="flex flex-col gap-3">
        {sugerencias && sugerencias.length > 0 && (
          <div className="flex flex-wrap gap-2" role="group" aria-label={i18nT("Phrases to try")}>
            {sugerencias.map((frase) => (
              <button
                key={frase}
                type="button"
                disabled={status.loading}
                onClick={() => void enviar(frase)}
                className="min-h-11 rounded-full border border-control-border px-4 text-sm text-headline transition-colors hover:border-focus/60 hover:bg-focus/10 disabled:opacity-50"
              >
                {frase}
              </button>
            ))}
          </div>
        )}
        <Textarea
          aria-label={i18nT("Test message")}
          onChange={(e) => setTexto(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void enviar();
            }
          }}
          placeholder={i18nT("Type as if you were the customer… (Enter sends, Shift+Enter adds a line break)")}
          rows={3}
          value={texto_}
        />
        <div className="flex flex-wrap items-center gap-3">
          <Button disabled={status.loading} onClick={() => void enviar()} variant="accent">
            {status.loading ? i18nT("Processing…") : i18nT("Send")}
          </Button>
          <Button disabled={status.loading} onClick={() => void reiniciar()} variant="outline">
            {i18nT("Restart test")}
          </Button>
          <span className="text-sh-caption text-text-soft">{i18nT("Nothing is sent to your customers.")}</span>
          <FormFeedback error={status.error} />
        </div>
      </div>
    </div>
  );
}
