"use client";

import { createContext, useContext, useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { BookOpen, CircleHelp, Loader2, Mail, MessageSquareWarning, RotateCcw, SendHorizontal, SquarePen, ThumbsDown, ThumbsUp, X } from "lucide-react";

import { TextoDeRespuesta } from "@/components/ayuda/texto-de-respuesta";
import { Button } from "@/components/ui/button";
import { fondoModal, posicionPanelLateral } from "@/components/ui/capa-modal";
import { Textarea } from "@/components/ui/textarea";
import type { AyudaInicio, AyudaRespuesta } from "@/lib/api/types";
import { ETIQUETA_DE_MOTIVO, MOTIVOS, PREGUNTA_MAX, PREGUNTA_MIN, hrefDeFuente, seccionDeAyuda, textoDeRespuesta } from "@/lib/ayuda/chat";
import { useChatDeAyuda, type Mensaje } from "@/lib/ayuda/use-chat-de-ayuda";
import { abrirReporte } from "@/lib/feedback";
import { locale, t } from "@/lib/i18n";
import { cn } from "@/lib/utils";

type Chat = ReturnType<typeof useChatDeAyuda>;
type Ayuda = {
  abierto: boolean;
  abrir: () => void;
  cerrar: () => void;
  chat: Chat;
  correo: string;
  reportes: boolean;
};

const AyudaContext = createContext<Ayuda | null>(null);

const BOTON = "boton-de-ayuda";
/** Cerrar devuelve el foco a donde se abrió. */
const enfocarBoton = () => document.getElementById(BOTON)?.focus();

/** La ayuda está abierta: el menú lateral automático se pliega para dejarle ancho al contenido. */
export const useAyudaAbierta = () => useContext(AyudaContext)?.abierto ?? false;

/** Por debajo de 1280 px no cabe una columna al lado: la ayuda es una hoja que se cierra para volver. */
function useSinColumna() {
  const [chica, setChica] = useState(false);
  useEffect(() => {
    const consulta = window.matchMedia?.("(max-width: 1279px)");
    if (!consulta) return;
    const actualizar = () => setChica(consulta.matches);
    actualizar();
    consulta.addEventListener("change", actualizar);
    return () => consulta.removeEventListener("change", actualizar);
  }, []);
  return chica;
}

/**
 * Chat de ayuda del panel (SPEC-64, HU-AYU-05). El estado vive en el layout: la conversación sigue al cambiar de
 * sección. Sin `inicio` (ayuda apagada o sin contenido) el botón y el panel no se pintan.
 */
export function ChatDeAyudaProvider({
  inicio,
  reportes,
  memoria,
  children,
}: {
  inicio: AyudaInicio | null;
  /** «Reportar un problema» está encendido. */
  reportes: boolean;
  memoria: string;
  children: ReactNode;
}) {
  const [abierto, setAbierto] = useState(false);
  const ruta = usePathname() ?? "";
  const chat = useChatDeAyuda({ abierto, inicio, memoria, ruta, seccion: seccionDeAyuda(ruta) });
  const valor: Ayuda | null = inicio && {
    abierto,
    abrir: () => setAbierto(true),
    cerrar: () => {
      setAbierto(false);
      enfocarBoton();
    },
    chat,
    correo: inicio.correo_soporte,
    reportes,
  };
  return <AyudaContext.Provider value={valor}>{children}</AyudaContext.Provider>;
}

/** Botón de la barra superior. */
export function BotonDeAyuda() {
  const ayuda = useContext(AyudaContext);
  if (!ayuda) return null;
  return (
    <button
      id={BOTON}
      type="button"
      aria-label={t("Help")}
      aria-expanded={ayuda.abierto}
      onClick={ayuda.abierto ? ayuda.cerrar : ayuda.abrir}
      className={cn(
        "flex h-9 min-w-9 shrink-0 items-center justify-center gap-2 rounded-md text-sm font-medium text-text-soft transition-colors duration-150 hover:bg-hover hover:text-headline focus-visible:outline-2 focus-visible:outline-focus lg:px-2.5",
        ayuda.abierto && "bg-hover text-headline",
      )}
    >
      <CircleHelp className="h-5 w-5" aria-hidden />
      <span className="hidden lg:inline">{t("Help")}</span>
    </button>
  );
}

/** Columna a la derecha del contenido en escritorio; hoja modal en pantallas chicas. */
export function PanelDeAyuda() {
  const ayuda = useContext(AyudaContext);
  const sinColumna = useSinColumna();
  const titulo = useId();
  if (!ayuda) return null;
  const { abierto, cerrar } = ayuda;

  if (sinColumna) {
    return (
      <DialogPrimitive.Root open={abierto} onOpenChange={(v) => !v && cerrar()}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className={fondoModal} />
          <DialogPrimitive.Content
            aria-describedby={undefined}
            // La hoja retiene el foco hasta desmontarse: se devuelve al botón al terminar de cerrar.
            onCloseAutoFocus={(e) => {
              e.preventDefault();
              enfocarBoton();
            }}
            className={cn(posicionPanelLateral, "flex w-full flex-col border-l border-border bg-surface shadow-elev-3 focus:outline-none sm:max-w-md")}
          >
            <Conversacion ayuda={ayuda} titulo={<DialogPrimitive.Title className={TITULO}>{t("Help")}</DialogPrimitive.Title>} />
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    );
  }
  if (!abierto) return null;
  return (
    <aside
      aria-labelledby={titulo}
      onKeyDown={(e) => {
        if (e.key !== "Escape" || e.defaultPrevented) return;
        e.stopPropagation();
        cerrar();
      }}
      className="flex h-full w-96 shrink-0 flex-col border-l border-border-soft bg-surface print:hidden"
    >
      <Conversacion ayuda={ayuda} enfocar titulo={<h2 id={titulo} className={TITULO}>{t("Help")}</h2>} />
    </aside>
  );
}

const TITULO = "min-w-0 flex-1 font-display text-sh-block text-headline";

function Conversacion({ ayuda, titulo, enfocar = false }: { ayuda: Ayuda; titulo: ReactNode; enfocar?: boolean }) {
  const { chat, cerrar } = ayuda;
  const [texto, setTexto] = useState("");
  const campo = useRef<HTMLTextAreaElement>(null);
  const lista = useRef<HTMLDivElement>(null);
  const ultimo = chat.mensajes.at(-1);

  useEffect(() => {
    if (enfocar) campo.current?.focus();
  }, [enfocar]);

  // La última pregunta queda arriba: la respuesta se lee desde el principio.
  useEffect(() => {
    const caja = lista.current;
    const pregunta = caja?.querySelector<HTMLElement>("[data-mensaje]:last-child");
    if (caja && pregunta) caja.scrollTop += pregunta.getBoundingClientRect().top - caja.getBoundingClientRect().top - 16;
  }, [ultimo?.clave, ultimo?.estado]);

  const sePuede = texto.trim().length >= PREGUNTA_MIN && !chat.esperando && !chat.cargando;
  function enviar(e?: FormEvent) {
    e?.preventDefault();
    if (!sePuede) return;
    chat.preguntar(texto);
    setTexto("");
  }
  function alTeclear(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
    e.preventDefault();
    enviar();
  }

  return (
    <>
      <header className="flex h-16 shrink-0 items-center gap-1 border-b border-border-soft pl-5 pr-3">
        {titulo}
        {chat.mensajes.length > 0 && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              chat.empezarDeNuevo();
              campo.current?.focus();
            }}
          >
            <SquarePen className="h-4 w-4" aria-hidden />
            {t("New question")}
          </Button>
        )}
        <Button type="button" variant="ghost" size="icon" aria-label={t("Close help")} onClick={cerrar}>
          <X className="h-4 w-4" aria-hidden />
        </Button>
      </header>

      <div ref={lista} className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-5">
        {chat.cargando ? (
          <Buscando texto={t("Loading your conversation…")} />
        ) : chat.mensajes.length === 0 ? (
          <Bienvenida sugerencias={chat.sugerencias} onElegir={chat.preguntar} />
        ) : null}
        <div role="log" aria-label={t("Conversation with help")} className="flex flex-col gap-6">
          {chat.mensajes.map((m) => (
            <Vuelta key={m.clave} mensaje={m} ayuda={ayuda} />
          ))}
        </div>
      </div>

      <form onSubmit={enviar} className="shrink-0 border-t border-border-soft p-4">
        <div className="flex items-end gap-2">
          <Textarea
            ref={campo}
            rows={2}
            value={texto}
            maxLength={PREGUNTA_MAX}
            aria-label={t("Your question")}
            placeholder={t("Ask how to do something…")}
            onChange={(e) => setTexto(e.target.value)}
            onKeyDown={alTeclear}
            className="max-h-40 min-h-16 resize-none"
          />
          <Button type="submit" size="icon" className="h-10 w-10 shrink-0" aria-label={t("Send question")} disabled={!sePuede}>
            <SendHorizontal className="h-4 w-4" aria-hidden />
          </Button>
        </div>
        <p className="mt-2 text-sh-caption text-text-soft">
          {t("Answers generated with AI from the SolversHub guide. Check important details.")} {t("Don't write passwords or your customers' details.")}
        </p>
      </form>
    </>
  );
}

function Bienvenida({ sugerencias, onElegir }: { sugerencias: string[]; onElegir: (texto: string) => void }) {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1.5">
        <p className="text-sh-body font-medium text-headline">{t("What do you need to do?")}</p>
        <p className="text-sh-dense text-body">{t("I explain how to use and set up SolversHub, using the official guide. I can't see or change your business.")}</p>
        {locale() !== "es" && <p className="text-sh-dense text-body">{t("For now, help answers in Spanish.")}</p>}
      </div>
      {sugerencias.length > 0 && (
        <ul aria-label={t("Example questions")} className="flex flex-col gap-2">
          {sugerencias.map((s) => (
            <li key={s}>
              <button
                type="button"
                onClick={() => onElegir(s)}
                className="w-full rounded-md border border-border-soft px-3 py-2.5 text-left text-sh-dense text-headline transition-colors hover:border-focus/50 hover:bg-hover focus-visible:outline-2 focus-visible:outline-focus"
              >
                {s}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Buscando({ texto }: { texto: string }) {
  return (
    <p className="flex items-center gap-2 text-sh-dense text-text-soft">
      <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden />
      {texto}
    </p>
  );
}

function Vuelta({ mensaje, ayuda }: { mensaje: Mensaje; ayuda: Ayuda }) {
  const { chat } = ayuda;
  return (
    <div data-mensaje className="flex flex-col gap-3">
      <p className="self-end whitespace-pre-wrap break-words rounded-lg bg-hover px-3.5 py-2.5 text-sh-dense text-headline">
        <span className="sr-only">{t("You asked:")} </span>
        {mensaje.pregunta}
      </p>
      {mensaje.estado === "enviando" && <Buscando texto={t("Looking in the guide…")} />}
      {mensaje.estado === "error" && (
        <div className="flex flex-col items-start gap-2">
          <p className="text-sh-dense text-status-danger-fg">{mensaje.error}</p>
          <Button type="button" variant="outline" size="sm" disabled={chat.esperando} onClick={() => chat.reintentar(mensaje)}>
            <RotateCcw className="h-4 w-4" aria-hidden />
            {t("Try again")}
          </Button>
        </div>
      )}
      {mensaje.respuesta && mensaje.estado === "lista" && <Respuesta respuesta={mensaje.respuesta} pregunta={mensaje.pregunta} ayuda={ayuda} />}
    </div>
  );
}

function Respuesta({ respuesta, pregunta, ayuda }: { respuesta: AyudaRespuesta; pregunta: string; ayuda: Ayuda }) {
  const { acciones } = respuesta;
  const reportar = ayuda.reportes && acciones.includes("reportar_problema");
  const escribir = acciones.includes("escribir_a_soporte");
  return (
    <div className="flex flex-col gap-4">
      <TextoDeRespuesta texto={textoDeRespuesta(respuesta)} />
      {respuesta.fuentes.length > 0 && (
        <ul aria-label={t("Where this comes from")} className="flex flex-col gap-1.5">
          {respuesta.fuentes.map((f) => (
            <li key={`${f.slug}#${f.ancla}`}>
              <a
                href={hrefDeFuente(f)}
                target="_blank"
                rel="noopener"
                className="inline-flex items-start gap-2 rounded-sm text-sh-dense text-link hover:underline focus-visible:outline-2 focus-visible:outline-focus"
              >
                <BookOpen className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                <span>
                  {f.titulo}
                  {f.pagina !== f.titulo && <span className="text-text-soft"> · {f.pagina}</span>}
                  <span className="sr-only"> {t("(opens in a new tab)")}</span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}
      {(reportar || escribir) && (
        <div className="flex flex-wrap gap-2">
          {reportar && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                // El formulario es modal: la ayuda se cierra y la conversación queda guardada.
                ayuda.cerrar();
                abrirReporte({
                  titulo: pregunta,
                  descripcion: t("I asked help: “{pregunta}” and it didn't have the answer.", { pregunta }),
                });
              }}
            >
              <MessageSquareWarning className="h-4 w-4" aria-hidden />
              {t("Report a problem")}
            </Button>
          )}
          {escribir && (
            <Button variant="outline" size="sm" asChild>
              <a href={`mailto:${ayuda.correo}`}>
                <Mail className="h-4 w-4" aria-hidden />
                {t("Write to support")}
              </a>
            </Button>
          )}
        </div>
      )}
      <Calificacion respuesta={respuesta} calificar={ayuda.chat.calificar} />
    </div>
  );
}

function Calificacion({ respuesta, calificar }: { respuesta: AyudaRespuesta; calificar: Chat["calificar"] }) {
  const [fallo, setFallo] = useState(false);
  const enviar = async (...cambio: [boolean, (typeof MOTIVOS)[number]?]) => setFallo(!(await calificar(respuesta, ...cambio)));
  const pulgar = (util: boolean) => cn("h-8 w-8 text-text-soft", respuesta.util === util && "bg-focus/10 text-headline");
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-1">
        <span className="mr-1 text-sh-caption text-text-soft">{t("Did this help?")}</span>
        <Button type="button" variant="ghost" size="icon" className={pulgar(true)} aria-label={t("Yes, it helped")} aria-pressed={respuesta.util === true} onClick={() => void enviar(true)}>
          <ThumbsUp className="h-4 w-4" aria-hidden />
        </Button>
        <Button type="button" variant="ghost" size="icon" className={pulgar(false)} aria-label={t("No, it didn't help")} aria-pressed={respuesta.util === false} onClick={() => void enviar(false)}>
          <ThumbsDown className="h-4 w-4" aria-hidden />
        </Button>
      </div>
      {respuesta.util === false && (
        <div role="group" aria-label={t("What was missing?")} className="flex flex-wrap gap-1.5">
          {MOTIVOS.map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={respuesta.motivo_no_util === m}
              onClick={() => void enviar(false, m)}
              className={cn(
                "min-h-8 rounded-full border border-control-border px-3 py-1 text-sh-caption text-body transition-colors hover:bg-hover focus-visible:outline-2 focus-visible:outline-focus",
                respuesta.motivo_no_util === m && "border-focus bg-focus/10 text-headline",
              )}
            >
              {ETIQUETA_DE_MOTIVO[m]}
            </button>
          ))}
        </div>
      )}
      {fallo && <p className="text-sh-caption text-status-danger-fg">{t("We couldn't save your rating. Try again.")}</p>}
    </div>
  );
}
