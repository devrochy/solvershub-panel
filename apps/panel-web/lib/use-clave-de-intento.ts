"use client";

import { useCallback, useRef } from "react";

/**
 * La `Idempotency-Key` de un intento: la misma mientras no cambie lo que se envía, para que un doble clic o un
 * reintento tras un corte no cobre ni devuelva dos veces; una nueva si cambia, porque el servidor rechaza la anterior
 * con otro contenido.
 */
export function useClaveDeIntento(): (contenido: string) => string {
  const ultima = useRef<{ contenido: string; clave: string } | null>(null);
  return useCallback((contenido) => {
    if (ultima.current?.contenido !== contenido) ultima.current = { contenido, clave: crypto.randomUUID() };
    return ultima.current.clave;
  }, []);
}
