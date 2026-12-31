import { useId, type ReactNode } from "react";
import Link from "next/link";

import { BotonDeAjuste } from "@/components/domain/agentes/recorrido/panel-de-ajuste";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import type { PublishTarget } from "@/lib/api/types";
import {
  destinoElegible,
  motivoNoElegible,
  sinConexionRestringida,
  TEXTO_SIN_CONEXION_RESTRINGIDA,
} from "@/lib/asistente-personal";
import { sugerenciasDePrueba } from "@/lib/carga-de-datos";
import { canalLabel, habilidadLabel } from "@/lib/labels";
import { creditosEnPalabras, NIVELES_IA, type NivelIa } from "@/lib/nivel-ia";
import { FRASES_DE_PRUEBA, type TipoDeNegocio } from "@/lib/onboarding";

import type { PreguntaDeLaLista } from "./pregunta-del-recorrido";
import { t, tr } from "@/lib/i18n";

/** La línea de «Opciones avanzadas» de la estación 5 (dueño, 2026-11-27 y 2026-12-22): el horario, que antes iba en Habilidades, y el nivel de IA. */
export const AVANZADAS_DE_REVISAR = () => t("Business hours and the AI level it replies with.");

/** «Escribe aquí para probar a Laura»: el aviso del celular en la última prueba (tablero `E5S`). */
export function avisoDeLaPrueba(nombre: string): string {
  return t("Write here to test {nombre}", { nombre });
}

/** Las frases de la última prueba: lo cargado en «Datos para probar» primero y después las del tipo, sin repetir. */
export function frasesDeLaUltimaPrueba(
  cargados: readonly { tipo: string; nombre: string }[],
  tipo: TipoDeNegocio | null | undefined,
): string[] {
  return [...new Set([...sugerenciasDePrueba([...cargados]), ...(tipo ? FRASES_DE_PRUEBA[tipo] : [])])].slice(0, 3);
}

/** Nombre visible de una conexión de «Dónde atiende». */
export function nombreDeLaConexion(d: Pick<PublishTarget, "label" | "channel">): string {
  return d.label || canalLabel(d.channel);
}

/**
 * El nivel de IA en «Opciones avanzadas» de la estación 5: el actual con su gasto aproximado, lo que trae el plan y
 * «Cambiar». Se cambia en la ficha del agente (Consumo), no aquí: el cambio corre al publicar y puede chocar con el
 * plan (409). Sin `hrefCambiar` (la bienvenida, donde el panel no se abre hasta terminar) «Cambiar» va como texto.
 */
export function LineaDelNivelDeIa({
  nivel,
  incluyeAvanzado,
  hrefCambiar,
  onCambiar,
}: {
  nivel: NivelIa;
  /** `null`: el plan no se pudo leer, y no se dice qué trae. */
  incluyeAvanzado: boolean | null;
  hrefCambiar?: string;
  /** En Nuevo agente «Cambiar» abre el panel lateral del nivel (HU-UX-34). */
  onCambiar?: () => void;
}) {
  const idTitulo = useId();
  const actual = NIVELES_IA.find((n) => n.value === nivel) ?? NIVELES_IA[0];
  const delPlan =
    incluyeAvanzado === null
      ? null
      : incluyeAvanzado
        ? t("Your plan includes Standard and Advanced.")
        : t("Your plan includes Standard. Advanced comes with Premium and Enterprise.");
  return (
    <section aria-labelledby={idTitulo} className="flex flex-col gap-1">
      <h3 id={idTitulo} className="font-display text-base font-semibold text-headline">
        {t("AI level")}
      </h3>
      <p className="text-sm text-body">
        {tr("Replies with the <0>{label}</0> level · {creditosEnPalabras}.", { label: actual.label, creditosEnPalabras: creditosEnPalabras(actual.value) }, [(dentro) => <span className="font-medium text-headline">{dentro}</span>])}{" "}
        {onCambiar ? (
          <BotonDeAjuste onClick={onCambiar}>{t("Change")}</BotonDeAjuste>
        ) : hrefCambiar ? (
          <Link href={hrefCambiar} className="font-medium text-link underline-offset-2 hover:underline">
            {t("Change")}
          </Link>
        ) : (
          t("You can change it later on the agent's profile, under Usage.")
        )}
      </p>
      {delPlan && <p className="text-sm text-text-soft">{delPlan}</p>}
    </section>
  );
}

/** Una fila de «¿Dónde atiende?»: el canal, qué es y su control (interruptor, «Encendido» o un enlace). */
function FilaDeCanal({ titulo, descripcion, control }: { titulo: string; descripcion: ReactNode; control?: ReactNode }) {
  return (
    <li className="flex items-center gap-3 rounded-lg border border-border-soft bg-surface px-4 py-3">
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="text-sm font-semibold text-headline">{titulo}</p>
        <p className="text-sm text-text-soft">{descripcion}</p>
      </div>
      {control}
    </li>
  );
}

export type CanalesDeLaRevision =
  | {
      /** Nuevo agente: las conexiones de `publish-targets`, con interruptor. */
      tipo: "conexiones";
      destinos: readonly PublishTarget[];
      destinosError: string | null;
      elegidas: readonly string[];
      /** HU-PERS-09: un asistente personal solo atiende en una conexión restringida. */
      personal?: boolean;
      /** Cobranza: el chat web no confirma quién escribe, así que no puede decirle su saldo. */
      necesitaSaberQuienEscribe?: boolean;
      alternar: (id: string, activo: boolean) => void;
      /** Sin chat web en el negocio: lo enciende (cerrado al público, sin dominios) y vuelve a cargar los canales. */
      encenderChatWeb?: () => void;
      encendiendoChatWeb?: boolean;
      error?: string;
    }
  | {
      /** La bienvenida (D-SPEC-52-10): informativa, sin backend. */
      tipo: "informativa";
    };

/**
 * Las preguntas de la estación 5, una a la vez (HU-UX-31, tablero `E5S`): «¿Todo quedó como querías?» con el
 * resumen y lo que queda por configurar, «Hazle una última prueba» en el celular y «¿Dónde atiende {nombre}?».
 *
 * La prueba se exige solo en la bienvenida (`pruebaExigida`), donde sin ella no se puede terminar (`finalizar`); en
 * Nuevo agente se publica como hoy, con o sin prueba. En la bienvenida «¿Dónde atiende?» es informativa: Chat web
 * encendido y WhatsApp como texto, sin enlace (el panel no se abre hasta terminar).
 */
export function preguntasDeRevisar({
  nombre,
  revision,
  pendientes,
  prueba,
  canales,
}: {
  nombre: string;
  /** El resumen de las estaciones y lo que queda por configurar después. */
  revision: ReactNode;
  /** Cuántas cosas quedan por configurar después (para la línea de la respondida). */
  pendientes: number;
  prueba: {
    /** Mensajes del dueño en esta visita. */
    mensajes: number;
    /** Ya le escribió y le contestó (en la bienvenida lo recuerda el recorrido). */
    probado: boolean;
    exigida: boolean;
    /** Lo que va en la tarjeta: dónde escribir y cómo va. */
    contenido: ReactNode;
  };
  canales: CanalesDeLaRevision;
}): PreguntaDeLaLista[] {
  const deLaRevision: PreguntaDeLaLista = {
    id: "revision",
    titulo: t("Is everything the way you wanted?"),
    ayuda: t("This is what you set up. Change any stop without losing the rest."),
    respuesta:
      pendientes > 0 ? (pendientes === 1 ? t("Reviewed · {pendientes} thing to set up later", { pendientes }) : t("Reviewed · {pendientes} things to set up later", { pendientes })) : t("Reviewed"),
    contenido: revision,
  };

  const deLaPrueba: PreguntaDeLaLista = {
    id: "prueba",
    titulo: t("Give it one last test"),
    ayuda: t("Write to it on the preview phone as a customer would. It replies right there."),
    respuesta:
      prueba.mensajes > 0
        ? (prueba.mensajes === 1 ? t("{mensajes} test message", { mensajes: prueba.mensajes }) : t("{mensajes} test messages", { mensajes: prueba.mensajes }))
        : prueba.probado
          ? t("You've already written to it")
          : t("Not tested"),
    puedeContinuar: !prueba.exigida || prueba.probado,
    contenido: prueba.contenido,
  };

  let deLosCanales: PreguntaDeLaLista;
  if (canales.tipo === "informativa") {
    deLosCanales = {
      id: "canales",
      titulo: t("Where does {nombre} serve?", { nombre }),
      ayuda: t("When you finish, it stays serving in your test chat. You add other channels later."),
      respuesta: t("Web chat"),
      contenido: (
        <ul className="flex flex-col gap-2" aria-label={t("Channels")}>
          <FilaDeCanal
            titulo={t("Web chat")}
            descripcion={t("Your test chat: only you see it, closed to the public.")}
            control={<span className="shrink-0 text-sm font-medium text-status-success-fg">{t("On||encendido")}</span>}
          />
          <FilaDeCanal titulo="WhatsApp" descripcion={t("You connect it after finishing, in Connections.")} />
        </ul>
      ),
    };
  } else {
    const { destinos, destinosError, elegidas, alternar, error, personal = false, necesitaSaberQuienEscribe = false, encenderChatWeb, encendiendoChatWeb } = canales;
    const sinRestringida = sinConexionRestringida(destinos, personal);
    const elegidosVisibles = destinos.filter((d) => elegidas.includes(d.connection_id)).map(nombreDeLaConexion);
    const conWhatsApp = destinos.some((d) => d.channel === "whatsapp");
    // Un asistente personal solo atiende en una conexión restringida: el chat web es público.
    const ofrecerChatWeb = !!encenderChatWeb && !personal && !destinosError && !destinos.some((d) => d.channel === "web");
    deLosCanales = {
      id: "canales",
      titulo: t("Where does {nombre} serve?", { nombre }),
      ayuda: t("When you publish, it's active on the channels that are on. You can add more later."),
      respuesta: elegidosVisibles.length > 0 ? elegidosVisibles.join(" y ") : t("No channel"),
      puedeContinuar: elegidas.length > 0,
      contenido: (
        <div className="flex flex-col gap-2">
          {sinRestringida && !destinosError && (
            <div role="status" className="flex flex-col gap-1 rounded-md bg-status-warning-bg px-3 py-2 text-sm text-status-warning-fg">
              <p>{TEXTO_SIN_CONEXION_RESTRINGIDA()}</p>
              <Link href="/connections" className="font-medium underline underline-offset-2">
                {t("Go to Connections")}
              </Link>
            </div>
          )}
          {destinosError && (
            <p role="alert" className="text-sm text-status-danger-fg">
              {t("Couldn't load the connections: {destinosError}", { destinosError })}
            </p>
          )}
          <ul className="flex flex-col gap-2" aria-label={t("Channels")}>
            {destinos.map((d) => {
              const titulo = nombreDeLaConexion(d);
              const motivo = motivoNoElegible(d, personal);
              return (
                <FilaDeCanal
                  key={d.connection_id}
                  titulo={titulo}
                  descripcion={
                    motivo ? (
                      <>
                        {motivo.texto}
                        {motivo.href && motivo.enlace && (
                          <>
                            {" "}
                            <Link href={motivo.href} className="font-medium text-link underline-offset-2 hover:underline">
                              {motivo.enlace}
                            </Link>
                          </>
                        )}
                      </>
                    ) : d.covers_skills && d.channel === "web" && necesitaSaberQuienEscribe ? (
                      t("Here it doesn't know who's writing: it answers questions but doesn't give balances. For collections, use WhatsApp.")
                    ) : d.covers_skills ? (
                      d.label ? (
                        canalLabel(d.channel)
                      ) : personal ? (
                        t("Only you write to it here.")
                      ) : (
                        t("Your customers write to it here.")
                      )
                    ) : (
                      t("Missing skills: {missing_skills}.", { missing_skills: d.missing_skills.map(habilidadLabel).join(", ") })
                    )
                  }
                  control={
                    <Switch
                      checked={elegidas.includes(d.connection_id)}
                      disabled={!destinoElegible(d, personal)}
                      onCheckedChange={(activo) => alternar(d.connection_id, activo)}
                      aria-label={t("Serves on {titulo}", { titulo })}
                    />
                  }
                />
              );
            })}
            {ofrecerChatWeb && (
              <FilaDeCanal
                titulo={t("Web chat")}
                descripcion={t("It isn't on yet. It stays closed to the public until you add domains.")}
                control={
                  <Button type="button" size="sm" variant="outline" onClick={encenderChatWeb} disabled={encendiendoChatWeb}>
                    {t("Turn on web chat")}
                  </Button>
                }
              />
            )}
            {!conWhatsApp && (
              <FilaDeCanal
                titulo="WhatsApp"
                descripcion={t("There's no number connected yet.")}
                control={
                  <Link href="/connections" className="shrink-0 text-sm font-medium text-link underline-offset-2 hover:underline">
                    {t("Connect in Connections")}
                  </Link>
                }
              />
            )}
          </ul>
          {destinos.length === 0 && !destinosError && !ofrecerChatWeb && (
            <p className="text-sm text-body">{t("Connect a channel in Connections and come back here to publish.")}</p>
          )}
          {error && (
            <p role="alert" className="text-sm text-status-danger-fg">
              {error}
            </p>
          )}
        </div>
      ),
    };
  }

  return [deLaRevision, deLaPrueba, deLosCanales];
}
