"use client";

import { useState, type ReactNode } from "react";
import { X } from "lucide-react";

import type { EstacionDeLaRuta } from "@/lib/ruta-de-lanzamiento";
import { cn } from "@/lib/utils";
import type { CargadoDeVistaPrevia, FrasePropiaDePrueba, TipoDeChat } from "@/lib/vista-previa";

import { CajaSinEscribir, ChatDeVistaPrevia } from "./vista-previa-whatsapp";
import { localizedList, t } from "@/lib/i18n";

/** La leyenda del celular: el chat es una vista previa y los canales se conectan después. */
export const LEYENDA_DEL_CELULAR = () => t("Preview: it doesn't message anyone. You connect your channels later.");

/**
 * El celular del recorrido del agente (HU-UX-26, D-SPEC-52-2, tablero `CelularCanales`): el chat simulado de la
 * estación (`ChatDeVistaPrevia`) dentro de un teléfono, sobre un fondo suave con los 8 canales (WhatsApp, Web,
 * Instagram, Correo, Catálogo, Agenda, Pagos y CRM) en dos rieles pegados a sus costados y unidos en red: una línea
 * punteada por canal hasta el celular y una cadena vertical entre los de cada riel. Los canales son adorno
 * (`aria-hidden`, siempre iguales) y se ocultan cuando la sección mide menos de 26rem por dentro.
 *
 * Celular en red (feedback de Gym Rob, 2026-11-30): proporción 18:25, hasta 576 px de ancho y a casi todo el alto
 * de la pantalla (descontando `--celular-reserva`). Cuando la pantalla del teléfono pasa de 20rem, el chat va un
 * 15 % más grande. Va a la derecha de la ruta desde 1280 px y, por debajo, dentro del panel lateral de `BurbujaDePrueba`.
 *
 * Sin `tipo` o sin `estacion` no hay chat (todavía no hay tipo): el teléfono muestra `sinChat`. `pantalla`
 * reemplaza el chat simulado por otro contenido: la prueba real de la estación 5 (`ChatDelCelular`, HU-UX-31).
 * `aviso` es una línea que flota sobre la caja de texto («Escribe aquí para probar a Laura»), dentro del celular
 * para que el borde de la pantalla no la corte; se cierra con su × o al tocar una frase. Con `pantalla`, quien la
 * pasa lo cierra al escribir (deja de pasar `aviso`).
 */
export function CelularDeVistaPrevia({
  tipo,
  estacion,
  agente,
  negocio,
  cargados,
  sinChat = t("Choose what your agent will do to see it reply here."),
  aviso,
  onCerrarAviso,
  frasesPropias,
  pantalla,
  className,
}: {
  tipo: TipoDeChat | null | undefined;
  estacion?: EstacionDeLaRuta;
  agente: string;
  negocio: string;
  cargados?: readonly CargadoDeVistaPrevia[];
  sinChat?: ReactNode;
  aviso?: string;
  onCerrarAviso?: () => void;
  /** Frases propias del dueño para probar (estación 2, HU-UX-28); no reinician la conversación. */
  frasesPropias?: readonly FrasePropiaDePrueba[];
  /** Lo que va en la pantalla en vez del chat simulado (la prueba real de la estación 5). */
  pantalla?: ReactNode;
  className?: string;
}) {
  const [avisoCerrado, setAvisoCerrado] = useState(false);
  const verAviso = Boolean(aviso) && !avisoCerrado;
  function cerrarAviso() {
    setAvisoCerrado(true);
    onCerrarAviso?.();
  }

  return (
    <section
      aria-label={t("Preview of the agent on a phone")}
      className={cn(
        "@container/celular relative flex w-full flex-col items-center gap-2 overflow-hidden rounded-xl px-3 pb-3 pt-4",
        className,
      )}
      // Los `--sh-*` del tema (no los `--color-*`, que se resuelven en `:root`) para seguir un `data-theme` anidado.
      style={{
        background:
          "radial-gradient(circle at 12% 8%, color-mix(in oklab, var(--sh-focus) 20%, transparent), transparent 42%)," +
          "radial-gradient(circle at 92% 38%, color-mix(in oklab, var(--sh-data-cat-3) 16%, transparent), transparent 46%)," +
          "radial-gradient(circle at 30% 96%, color-mix(in oklab, var(--sh-blue-600) 16%, transparent), transparent 48%)," +
          "var(--sh-bg-deep)",
      }}
    >
      <div className="flex w-full items-center justify-center [--canales:0rem] @min-[26rem]/celular:[--canales:12rem]">
        <RielDeCanales canales={CANALES.slice(0, 4)} lado="izquierdo" />
        <div
          className="relative aspect-[18/25] shrink-0"
          // Hasta 576 px de ancho, dejando lugar a los rieles de canales y nunca más alto que la pantalla,
          // descontando encabezado, ruta y pie (`--celular-reserva`: la bienvenida y la burbuja reservan menos).
          style={{ width: "min(100% - var(--canales), 36rem, calc((100dvh - var(--celular-reserva, 22.5rem)) * 18 / 25))" }}
        >
          <div className="@container/pantalla flex h-full rounded-[2.5rem] border-2 border-border-strong bg-bg-deep p-2.5 shadow-elev-3">
            <div className="flex min-w-0 flex-1 @min-[20rem]/pantalla:[zoom:1.15]">
              {pantalla ? (
                pantalla
              ) : tipo && estacion ? (
                <ChatDeVistaPrevia
                  key={`${tipo}:${estacion}:${agente}:${cargados?.length ?? 0}`}
                  enCelular
                  tipo={tipo}
                  estacion={estacion}
                  agente={agente}
                  negocio={negocio}
                  cargados={cargados}
                  onProbar={verAviso ? cerrarAviso : undefined}
                  frasesPropias={frasesPropias}
                  className="min-w-0 flex-1"
                />
              ) : (
                <div className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-[1.75rem] bg-surface">
                  <div className="flex flex-1 items-center justify-center p-5 text-center text-sm text-body">{sinChat}</div>
                  <div className="border-t border-border-soft px-3 py-2.5">
                    <CajaSinEscribir />
                  </div>
                </div>
              )}
            </div>
          </div>
          {verAviso && (
            <div
              role="status"
              className="absolute bottom-[4.75rem] left-1 z-10 inline-flex max-w-[calc(100%-0.5rem)] items-center gap-2 rounded-full bg-focus py-2 pl-3.5 pr-2 text-[0.8125rem] font-semibold text-surface shadow-elev-3"
            >
              <span className="truncate">{aviso}</span>
              <button
                type="button"
                onClick={cerrarAviso}
                aria-label={t("Close notice")}
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-surface/15 hover:bg-surface/25"
              >
                <X className="h-3 w-3" strokeWidth={3} aria-hidden />
              </button>
              <span aria-hidden className="absolute -bottom-1 left-10 h-2.5 w-2.5 rotate-45 bg-focus" />
            </div>
          )}
        </div>
        <RielDeCanales canales={CANALES.slice(4)} lado="derecho" />
      </div>
      <p className="text-center text-xs text-text-soft">{LEYENDA_DEL_CELULAR()}</p>
    </section>
  );
}

type Canal = { etiqueta: string; color: string; icono: ReactNode };

const CANALES: readonly Canal[] = localizedList(() => [
  { etiqueta: "WhatsApp", color: "stroke-focus", icono: <path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" /> },
  {
    etiqueta: "Web",
    color: "stroke-data-1",
    icono: (
      <>
        <circle cx="12" cy="12" r="10" />
        <path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20M2 12h20" />
      </>
    ),
  },
  {
    etiqueta: "Instagram",
    color: "stroke-data-3",
    icono: (
      <>
        <rect x="2" y="2" width="20" height="20" rx="5" />
        <circle cx="12" cy="12" r="4" />
      </>
    ),
  },
  {
    etiqueta: t("Email"),
    color: "stroke-focus",
    icono: (
      <>
        <rect x="2" y="4" width="20" height="16" rx="2" />
        <path d="m22 7-10 6L2 7" />
      </>
    ),
  },
  {
    etiqueta: t("Catalog"),
    color: "stroke-data-3",
    icono: <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4ZM3 6h18M16 10a4 4 0 0 1-8 0" />,
  },
  {
    etiqueta: t("Scheduling"),
    color: "stroke-data-1",
    icono: (
      <>
        <rect x="3" y="4" width="18" height="18" rx="2" />
        <path d="M16 2v4M8 2v4M3 10h18" />
      </>
    ),
  },
  {
    etiqueta: t("Payments"),
    color: "stroke-focus",
    icono: (
      <>
        <rect x="2" y="5" width="20" height="14" rx="2" />
        <path d="M2 10h20" />
      </>
    ),
  },
  {
    etiqueta: "CRM",
    color: "stroke-data-3",
    icono: (
      <>
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M22 21v-2a4 4 0 0 0-3-3.87" />
        <circle cx="9" cy="7" r="4" />
      </>
    ),
  },
]);

/** Altura de cada canal en su riel, en % del alto del celular: separados como los de `CelularCanales`. */
const ALTO_DE_CANAL = ["14%", "37%", "61%", "84%"] as const;

/**
 * Un riel de 4 canales pegado a un costado del celular (tablero `CelularCanales`, celular en red): cada canal lleva
 * una línea punteada hasta el celular (`sh-red-flujo`, que fluye hacia él) y una cadena vertical punteada une a los 4.
 * Todo es adorno: el riel es `aria-hidden` y solo tiene el texto de las etiquetas.
 */
function RielDeCanales({ canales, lado }: { canales: readonly Canal[]; lado: "izquierdo" | "derecho" }) {
  const izquierdo = lado === "izquierdo";
  return (
    <div aria-hidden className="relative hidden w-24 shrink-0 self-stretch @min-[26rem]/celular:block">
      <span
        className="absolute left-1/2 w-px border-l border-dashed border-link/50"
        style={{ top: ALTO_DE_CANAL[0], bottom: `calc(100% - ${ALTO_DE_CANAL[3]})` }}
      />
      {canales.map((c, i) => (
        <span
          key={`${c.etiqueta}-linea`}
          className={cn(
            "sh-red-flujo absolute h-0.5 w-1/2 opacity-80",
            izquierdo ? "left-1/2" : "right-1/2 [animation-direction:reverse]",
            c.color.replace("stroke-", "text-"),
          )}
          style={{ top: ALTO_DE_CANAL[i] }}
        />
      ))}
      {canales.map((c, i) => (
        <svg
          key={c.etiqueta}
          viewBox="0 0 64 70"
          className="absolute left-1/2 block h-[4.375rem] w-16 -translate-x-1/2 -translate-y-6"
          style={{ top: ALTO_DE_CANAL[i] }}
          focusable="false"
        >
          <circle cx="32" cy="24" r="22" strokeWidth="1.5" strokeOpacity="0.7" className={cn("fill-surface", c.color)} />
          <g
            transform="translate(22 14) scale(0.833)"
            fill="none"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="stroke-link"
          >
            {c.icono}
          </g>
          <text x="32" y="64" textAnchor="middle" fontSize="11" className="fill-text-soft">
            {c.etiqueta}
          </text>
        </svg>
      ))}
    </div>
  );
}
