"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import type { AyudaConversacion, AyudaInicio, AyudaRespuesta } from "@/lib/api/types";
import type { Motivo } from "@/lib/ayuda/chat";
import { claveDeEnvio } from "@/lib/feedback";
import { t } from "@/lib/i18n";

export type Mensaje = {
  /** `Idempotency-Key`: un reintento la repite, así la misma pregunta no se paga dos veces. */
  clave: string;
  pregunta: string;
  estado: "enviando" | "lista" | "error";
  respuesta?: AyudaRespuesta;
  error?: string;
};

/** Con estos códigos la clave ya no sirve: el reintento necesita una nueva. */
const CLAVE_GASTADA = ["idempotency_key_en_uso", "idempotency_key_vencida"];

const llaveDeMemoria = (memoria: string) => `sh:ayuda:${memoria}`;

/** La pestaña recuerda solo el id: el texto de la conversación vive en el servidor. */
function recordar(memoria: string, id: string | null) {
  try {
    if (id) sessionStorage.setItem(llaveDeMemoria(memoria), id);
    else sessionStorage.removeItem(llaveDeMemoria(memoria));
  } catch {
    // Sin almacenamiento (modo privado) solo se pierde la conversación al recargar.
  }
}

function recordada(memoria: string): string | null {
  try {
    return sessionStorage.getItem(llaveDeMemoria(memoria));
  } catch {
    return null;
  }
}

/**
 * La conversación con la ayuda. Vive en el layout, así que sigue al cambiar de sección; al recargar la pestaña se
 * recupera del servidor. `memoria` identifica a la persona y el negocio.
 */
export function useChatDeAyuda({
  abierto,
  inicio,
  memoria,
  seccion,
  ruta,
}: {
  abierto: boolean;
  inicio: AyudaInicio | null;
  memoria: string;
  seccion: string | null;
  ruta: string;
}) {
  const [mensajes, setMensajes] = useState<Mensaje[]>([]);
  const [cargando, setCargando] = useState(false);
  const [sugerencias, setSugerencias] = useState<{ seccion: string | null; lista: string[] }>({
    seccion: null,
    lista: inicio?.sugerencias ?? [],
  });
  const conversacion = useRef<string | null>(null);
  // Sube con «Nueva pregunta»: lo que llegue de la conversación anterior se descarta.
  const tanda = useRef(0);
  const ocupado = useRef(false);
  const recuperada = useRef(false);

  const empezarDeNuevo = useCallback(() => {
    tanda.current += 1;
    ocupado.current = false;
    conversacion.current = null;
    recordar(memoria, null);
    setCargando(false);
    setMensajes([]);
  }, [memoria]);

  useEffect(() => {
    if (!abierto || recuperada.current) return;
    recuperada.current = true;
    const id = recordada(memoria);
    if (!id) return;
    const mia = tanda.current;
    void (async () => {
      setCargando(true);
      try {
        const res = await fetch(`/api/help/conversations/${encodeURIComponent(id)}`);
        if (mia !== tanda.current) return;
        if (res.ok) {
          const datos = (await res.json()) as AyudaConversacion;
          if (mia !== tanda.current) return;
          conversacion.current = id;
          setMensajes(datos.preguntas.map((r) => ({ clave: r.id, pregunta: r.pregunta ?? "", estado: "lista", respuesta: r })));
        } else if (res.status === 404) recordar(memoria, null);
      } catch {
        // Sin red se empieza con el chat vacío; el id queda para la próxima carga.
      } finally {
        if (mia === tanda.current) setCargando(false);
      }
    })();
  }, [abierto, memoria]);

  const vacio = mensajes.length === 0;
  useEffect(() => {
    if (!abierto || !vacio || !seccion || sugerencias.seccion === seccion) return;
    const control = new AbortController();
    void (async () => {
      try {
        const res = await fetch(`/api/help?section=${encodeURIComponent(seccion)}`, { signal: control.signal });
        if (!res.ok) return;
        const datos = (await res.json()) as AyudaInicio;
        setSugerencias({ seccion, lista: datos.sugerencias });
      } catch {
        // Quedan las que ya había.
      }
    })();
    return () => control.abort();
  }, [abierto, vacio, seccion, sugerencias.seccion]);

  const enviar = useCallback(
    async (mensaje: Mensaje) => {
      if (ocupado.current) return;
      ocupado.current = true;
      const mia = tanda.current;
      const cambiar = (cambio: Partial<Mensaje>) =>
        setMensajes((lista) => lista.map((m) => (m.clave === mensaje.clave ? { ...m, ...cambio } : m)));
      setMensajes((lista) => [
        ...lista.filter((m) => m.clave !== mensaje.clave),
        { ...mensaje, estado: "enviando", error: undefined },
      ]);
      try {
        const res = await fetch("/api/help/questions", {
          method: "POST",
          headers: { "Content-Type": "application/json", "Idempotency-Key": mensaje.clave },
          body: JSON.stringify({ pregunta: mensaje.pregunta, conversacion_id: conversacion.current, ruta }),
        });
        const cuerpo = (await res.json().catch(() => null)) as (AyudaRespuesta & { error?: string; code?: string }) | null;
        if (mia !== tanda.current) return;
        if (res.ok && cuerpo) {
          conversacion.current = cuerpo.conversacion_id;
          recordar(memoria, cuerpo.conversacion_id);
          cambiar({ estado: "lista", respuesta: cuerpo });
          return;
        }
        // La conversación ya no está: el reintento empieza otra.
        if (res.status === 404) {
          conversacion.current = null;
          recordar(memoria, null);
        }
        cambiar({
          estado: "error",
          error: res.status === 404 || !cuerpo?.error ? t("We couldn't answer. Try again.") : cuerpo.error,
          ...(CLAVE_GASTADA.includes(cuerpo?.code ?? "") ? { clave: claveDeEnvio() } : {}),
        });
      } catch {
        if (mia === tanda.current) cambiar({ estado: "error", error: t("We couldn't reach the server. Check your connection and try again.") });
      } finally {
        if (mia === tanda.current) ocupado.current = false;
      }
    },
    [memoria, ruta],
  );

  const preguntar = useCallback(
    (texto: string) => void enviar({ clave: claveDeEnvio(), pregunta: texto.trim(), estado: "enviando" }),
    [enviar],
  );

  /** Guarda o cambia la calificación; si no se pudo, vuelve a la de antes. */
  const calificar = useCallback(async (respuesta: AyudaRespuesta, util: boolean, motivo: Motivo | null = null): Promise<boolean> => {
    const poner = (valor: Pick<AyudaRespuesta, "util" | "motivo_no_util">) =>
      setMensajes((lista) =>
        lista.map((m) => (m.respuesta?.id === respuesta.id ? { ...m, respuesta: { ...m.respuesta, ...valor } } : m)),
      );
    poner({ util, motivo_no_util: motivo });
    const guardada = await fetch(`/api/help/questions/${respuesta.id}/rating`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ util, motivo_no_util: motivo }),
    }).then(
      (res) => res.ok,
      () => false,
    );
    if (!guardada) poner({ util: respuesta.util, motivo_no_util: respuesta.motivo_no_util });
    return guardada;
  }, []);

  return {
    mensajes,
    cargando,
    sugerencias: sugerencias.lista,
    esperando: mensajes.some((m) => m.estado === "enviando"),
    preguntar,
    reintentar: (mensaje: Mensaje) => void enviar(mensaje),
    empezarDeNuevo,
    calificar,
  };
}
