"use client";

import Link from "next/link";
import { AlertCircle, Lock } from "lucide-react";

import { BotonDeAjuste } from "@/components/domain/agentes/recorrido/panel-de-ajuste";
import type { PreguntaDeLaLista } from "@/components/domain/agentes/recorrido/pregunta-del-recorrido";
import { GrupoDeOpciones, TarjetaElegible } from "@/components/ui/elegibles";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { estadoDelAviso, type AvisoDatos } from "@/lib/aviso-datos";
import {
  METODOS_ENTREGA,
  NIVELES_EN_LA_RUTA,
  operacionesEnLaRuta,
  pistaDePiso,
  preguntaPorEntregas,
  resumenDeOperacion,
  type AccionPolitica,
  type AgenteDatos,
  type EstadoDatos,
  type MetodoEntrega,
  type NivelDato,
} from "@/lib/datos-cliente";
import { joinList, localized, localizedList, t } from "@/lib/i18n";

/** La ayuda de cada entrega en «¿Cómo entregas los pedidos?» (tablero `E3b`). */
const AYUDA_DE_ENTREGA: Record<MetodoEntrega, string> = localized(() => ({
  domicilio: t("You take the order to the customer's home."),
  recoger_en_tienda: t("The customer picks up the order at the business.||pasa-por-al"),
}));

/** La línea de «Opciones avanzadas» de la estación 3 (decisión del dueño, 2026-11-26). */
export function avanzadasDeDatos(porEntregas: boolean): string {
  return porEntregas
    ? t("What details it asks for per delivery method, whether it remembers people who've written before, and the data notice.")
    : t("Whether it remembers people who've written before, and the data notice.");
}

const RECUERDA = localizedList(() => [
  { id: "si", titulo: t("Yes, remember them"), ayuda: t("It looks up their details and history: it doesn't ask again for what it already knows.") },
  { id: "no", titulo: t("Not for now"), ayuda: t("It asks for the details in every conversation.") },
] as const);

/**
 * Las preguntas de la estación 3 · Datos del cliente de la ruta (HU-UX-29, tableros `E3b` variante `porEntrega` y
 * `E3-L-nuevo`), para `ListaDePreguntas`:
 * 1. «¿Cómo entregas los pedidos?»: solo si el agente vende con entrega; no deja seguir sin ninguna;
 * 2. sin entregas (Agenda), «¿Qué datos pide para agendar una cita?»: cada dato con Siempre, Si se puede y No; los
 *    que exige el sistema, con candado.
 *
 * Desde HU-UX-34 los datos por entrega y «¿Recuerda a quien ya te escribió?» van en «Opciones avanzadas».
 * Lo elegido lo guarda el editor al seguir (`PUT /datos-cliente`).
 */
export function preguntasDeDatos({
  politica,
  estado,
  metodos,
  onNivel,
  onMetodo,
  error,
}: {
  politica: AgenteDatos;
  estado: EstadoDatos;
  metodos: readonly MetodoEntrega[];
  onNivel: (accionId: string, clave: string, nivel: NivelDato) => void;
  onMetodo: (metodo: MetodoEntrega, activo: boolean) => void;
  /** El error de las entregas (ninguna encendida). */
  error?: string;
}): PreguntaDeLaLista[] {
  const entregas: PreguntaDeLaLista | null = preguntaPorEntregas(politica)
    ? {
        id: "entregas",
        titulo: t("How do you deliver orders?"),
        ayuda: t("Each method comes with just the needed details; you adjust them in Advanced options."),
        respuesta: joinList(METODOS_ENTREGA.filter((m) => metodos.includes(m.id)).map((m) => m.etiqueta)) || t("Nothing checked"),
        puedeContinuar: metodos.length > 0,
        contenido: (
          <div className="flex flex-col gap-3">
            <GrupoDeOpciones titulo={t("Delivery methods")} tituloOculto className="grid gap-3 sm:grid-cols-2">
              {METODOS_ENTREGA.map((m) => {
                const encendida = metodos.includes(m.id);
                return (
                  <TarjetaElegible
                    key={m.id}
                    multiple
                    nombre={`entrega-${m.id}`}
                    valor={m.id}
                    elegida={encendida}
                    onElegir={() => onMetodo(m.id, !encendida)}
                    titulo={m.etiqueta}
                    ayuda={AYUDA_DE_ENTREGA[m.id]}
                    className="w-full"
                  />
                );
              })}
            </GrupoDeOpciones>
            {(error || metodos.length === 0) && (
              <p role="alert" className="flex items-start gap-1.5 text-sm text-status-danger-fg">
                <AlertCircle aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
                {error ?? t("Check at least one so it can close orders.")}
              </p>
            )}
          </div>
        ),
      }
    : null;

  const datos = operacionesEnLaRuta(politica, metodos).map(
    ({ accion, entrega, titulo }): PreguntaDeLaLista => ({
      id: `datos-${accion.id}`,
      titulo,
      ayuda: entrega
        ? (entrega === "domicilio" ? t("It comes with just what's needed for home delivery. Adjust each field.") : t("It comes with just what's needed for in-store pickup. Adjust each field."))
        : t("It comes with just what's needed. Adjust each field."),
      respuesta: resumenDeOperacion(accion, estado),
      contenido: <DatosDeLaOperacion accion={accion} estado={estado[accion.id] ?? {}} onNivel={onNivel} />,
    }),
  );

  // HU-UX-34: con entregas el camino es solo «¿Cómo entregas…?»; los datos por entrega y «Recuerda» van en
  // «Opciones avanzadas» (`AjustesDeDatos`). Sin entregas (Agenda) los datos para agendar siguen en el camino.
  return entregas ? [entregas] : datos;
}

/** «¿Recuerda a quien ya te escribió?» y los datos por entrega, en «Opciones avanzadas» de la estación 3. */
export function AjustesDeDatos({
  nombre,
  politica,
  estado,
  metodos,
  herramientas,
  onNivel,
  onHerramientas,
}: {
  nombre: string;
  politica: AgenteDatos;
  estado: EstadoDatos;
  metodos: readonly MetodoEntrega[];
  herramientas: boolean;
  onNivel: (accionId: string, clave: string, nivel: NivelDato) => void;
  onHerramientas: (activo: boolean) => void;
}) {
  const quien = nombre || t("your agent");
  const porEntrega = preguntaPorEntregas(politica)
    ? operacionesEnLaRuta(politica, metodos)
    : [];
  return (
    <div className="flex flex-col gap-5">
      <section aria-labelledby="datos-recuerda" className="flex flex-col gap-2">
        <h3 id="datos-recuerda" className="font-display text-base font-semibold text-headline">
          {t("Should it remember people who've written before?")}
        </h3>
        <p className="text-sm text-body">{t("If it remembers them, {quien} won't ask them for the same details again.", { quien })}</p>
        <GrupoDeOpciones unica titulo={t("Should it remember people who've written before?")} tituloOculto className="grid gap-3 sm:grid-cols-2">
          {RECUERDA.map((r) => (
            <TarjetaElegible
              key={r.id}
              nombre={t("remembers")}
              valor={r.id}
              elegida={(r.id === "si") === herramientas}
              onElegir={(valor) => onHerramientas(valor === "si")}
              titulo={r.titulo}
              ayuda={r.ayuda}
              className="w-full"
            />
          ))}
        </GrupoDeOpciones>
      </section>
      {porEntrega.length > 0 && (
        <p className="text-sm text-body">
          {t("Already applied: {porEntrega}", { porEntrega: porEntrega.map(({ accion, titulo }) => `${titulo.split(" · ")[0]}: ${resumenDeOperacion(accion, estado)}`).join(" · ") })}
        </p>
      )}
      {porEntrega.map(({ accion, titulo }) => (
        <section key={accion.id} aria-label={titulo} className="flex flex-col gap-2">
          <h3 className="font-display text-base font-semibold text-headline">{titulo}</h3>
          <DatosDeLaOperacion accion={accion} estado={estado[accion.id] ?? {}} onNivel={onNivel} />
        </section>
      ))}
    </div>
  );
}

/** Los datos de una operación, cada uno con su nivel (tablero `E3b`, `esDatosEntrega`). */
function DatosDeLaOperacion({
  accion,
  estado,
  onNivel,
}: {
  accion: AccionPolitica;
  estado: Record<string, NivelDato>;
  onNivel: (accionId: string, clave: string, nivel: NivelDato) => void;
}) {
  const opciones = NIVELES_EN_LA_RUTA.map((n) => ({ value: n.id, label: n.etiqueta }));
  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-col divide-y divide-border-soft rounded-md border border-border-soft px-4">
        {accion.campos.map((campo) => {
          const nivel = estado[campo.clave] ?? campo.nivel;
          return (
            <li key={campo.clave} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
              <div className="min-w-0">
                <p className="text-sm font-medium text-headline">{campo.etiqueta}</p>
                {!campo.ajustable && (
                  <p className="flex items-center gap-1 text-xs text-text-soft">
                    <Lock aria-hidden className="h-3 w-3" />
                    {pistaDePiso(accion)}
                  </p>
                )}
              </div>
              {campo.ajustable ? (
                <SegmentedControl
                  label={t("{etiqueta}: when it asks for it", { etiqueta: campo.etiqueta })}
                  options={opciones}
                  value={nivel}
                  onChange={(valor) => onNivel(accion.id, campo.clave, valor as NivelDato)}
                  className="w-full shrink-0 sm:w-72"
                />
              ) : (
                <span className="inline-flex w-fit items-center gap-1.5 rounded-md border border-border-soft px-3 py-1.5 text-sm font-medium text-headline">
                  <Lock aria-hidden className="h-3.5 w-3.5" />
                  {NIVELES_EN_LA_RUTA.find((n) => n.id === nivel)?.etiqueta ?? t("Always")}
                </span>
              )}
            </li>
          );
        })}
      </ul>
      <p className="text-xs text-text-soft">
        {NIVELES_EN_LA_RUTA.map((n) => `${n.etiqueta}: ${n.ayuda.charAt(0).toLocaleLowerCase("es-CO")}${n.ayuda.slice(1)}`).join(" · ")}
      </p>
    </div>
  );
}

/**
 * El aviso de tratamiento de datos en «Opciones avanzadas» de la estación 3 (decisión del dueño, 2026-11-26): el
 * texto que el agente muestra antes de pedir datos personales. Una línea con su estado; en Nuevo agente con
 * «Cambiar en Configuración» y en la bienvenida como texto, porque el panel no se abre hasta terminar.
 */
export function LineaDelAviso({ aviso, conEnlace, onCambiar }: { aviso: AvisoDatos; conEnlace: boolean; onCambiar?: () => void }) {
  return (
    <div className="flex flex-col gap-1">
      <p className="font-display text-base font-semibold text-headline">{t("Data processing notice")}</p>
      <p className="text-sm text-body">
        {estadoDelAviso(aviso)}{" "}
        {onCambiar ? (
          <BotonDeAjuste onClick={onCambiar} ariaLabel={t("Change the data processing notice")}>
            {t("Change")}
          </BotonDeAjuste>
        ) : conEnlace ? (
          <Link
            href="/settings?seccion=datos-cliente"
            className="text-link underline-offset-2 hover:underline"
            aria-label={t("Change the data processing notice in Settings")}
          >
            {t("Change in Settings")}
          </Link>
        ) : (
          t("You can change it later in Settings.")
        )}
      </p>
    </div>
  );
}
