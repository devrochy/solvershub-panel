"use client";

import { createContext, useContext, useState, type ReactNode } from "react";

import { Marca } from "@/components/ui/marca";

/** Lo que muestra el escenario en una estación de la bienvenida. */
export type EscenarioDeLaEstacion = {
  /** El nombre del agente (franja del celular). */
  agente: string;
  titulo: string;
  bajada?: string;
  /** Más corta para la franja del celular; si falta, va `bajada`. */
  bajadaCorta?: string;
  /** El anillo de «listo» o la inicial, a la izquierda del título. */
  destacado?: ReactNode;
  leyenda?: string;
  children?: ReactNode;
};

const CabeceraDeLaRuta = createContext<HTMLElement | null>(null);

/**
 * El hueco del centro de la cabecera de la bienvenida donde `RecorridoDelAgente` pone la ruta fina (D-SPEC-52-11).
 * Fuera de `MarcoDeBienvenida` es `null` y la ruta queda en su fila, como en Nuevo agente.
 */
export function useCabeceraDeLaRuta(): HTMLElement | null {
  return useContext(CabeceraDeLaRuta);
}

/**
 * Marco a pantalla completa de la bienvenida (HU-UX-26, D-SPEC-52-2, tablero `E1-E-bienvenida`, que enmienda
 * D-SPEC-49-7): arriba, a todo el ancho, el logo horizontal de 44 px, la ruta de estaciones centrada (desde `lg`,
 * D-SPEC-52-11) y `extremo` («Seguir después») a la derecha. Por debajo de `lg` la ruta vuelve a su fila. El
 * celular va a la derecha, dentro de `RecorridoDelAgente`, como en Nuevo agente. Lo usan la estación 1
 * (`/bienvenida`) y las 2 a 5 (el editor del agente en modo bienvenida).
 *
 * Sin la fila de la ruta, el celular reserva menos alto (`--celular-reserva`).
 *
 * `EscenarioDeLaEstacion` queda solo para el escenario del catálogo hasta que se retire en HU-UX-31.
 */
export function MarcoDeBienvenida({
  extremo,
  children,
}: {
  /** A la derecha del logo: «Seguir después». */
  extremo?: ReactNode;
  children: ReactNode;
}) {
  const [hueco, setHueco] = useState<HTMLElement | null>(null);
  return (
    <CabeceraDeLaRuta.Provider value={hueco}>
      <div className="flex min-h-screen flex-col">
        <header className="relative flex min-h-[4.75rem] items-center justify-between gap-4 border-b border-border-soft px-4 py-3 md:px-8">
          <Marca pieza="horizontal" className="h-9 w-auto sm:h-11" />
          <div
            ref={setHueco}
            className="absolute left-1/2 top-1/2 hidden -translate-x-1/2 -translate-y-1/2 lg:block"
          />
          {extremo}
        </header>
        <main
          id="contenido"
          className="flex w-full min-w-0 flex-1 flex-col px-4 pt-6 md:px-6 lg:pt-8 lg:[--celular-reserva:16rem] xl:px-8"
        >
          {children}
        </main>
      </div>
    </CabeceraDeLaRuta.Provider>
  );
}
