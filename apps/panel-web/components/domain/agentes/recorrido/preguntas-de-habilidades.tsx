"use client";

import Link from "next/link";
import { AlertCircle } from "lucide-react";

import { BotonDeAjuste } from "@/components/domain/agentes/recorrido/panel-de-ajuste";
import type { PreguntaDeLaLista } from "@/components/domain/agentes/recorrido/pregunta-del-recorrido";
import { Badge } from "@/components/ui/badge";
import { GrupoDeOpciones, TarjetaElegible } from "@/components/ui/elegibles";
import { ListaDeFrases } from "@/components/ui/lista-de-frases";
import { frasesDistintas, MAX_FRASES_PROPIAS, type EstadoDelEditor, type SuperpoderEnEditor } from "@/lib/agentes-editor";
import type { Superpower } from "@/lib/api/types";
import { sePuedeEncender, type FormasDePago, type Metodo } from "@/lib/formas-de-pago";
import type { Pendiente } from "@/lib/frases-pendientes";
import { lineaDelHorario, tituloDeLasFrases, type FormasElegidas } from "@/lib/habilidades-de-la-ruta";
import type { HorarioDelAgente } from "@/lib/horario-del-agente";
import type { TipoDeNegocio } from "@/lib/onboarding";

/** Los títulos cortos de las formas de pago en la pregunta (tablero `E2-H`). */
const TITULO_DE_FORMA: Record<Metodo, string> = {
  efectivo_contraentrega: "Contra entrega",
  transferencia: "Transferencia",
  pago_en_linea: "Pago en línea",
};

function ErrorDeLaPregunta({ id, mensaje }: { id: string; mensaje?: string }) {
  if (!mensaje) return null;
  return (
    <p id={id} role="alert" className="flex items-start gap-1.5 text-sm text-status-danger-fg">
      <AlertCircle aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
      {mensaje}
    </p>
  );
}

/**
 * Las preguntas de la estación 2 · Habilidades de la ruta (HU-UX-28, tablero `E2-H`), para `ListaDePreguntas`:
 * 1. «¿Qué hará {nombre} por tus clientes?»: los superpoderes del tipo, como tarjetas de casilla, con lo que le
 *    falta a cada uno para funcionar del todo;
 * 2. «¿Cómo te pagan tus clientes?»: solo con Comercio (`formas`), Contra entrega, Transferencia y Pago en
 *    línea, que avisa si falta Wompi;
 * Las frases ya no son una pregunta del camino: viven en «Opciones avanzadas» (`FrasesDeLosPoderes`).
 *
 * Lo que se elige lo guarda el editor al continuar (`/draft`, `payment-types` y `/flow` si cambia el guion).
 */
export function preguntasDeHabilidades({
  nombre,
  catalogo,
  estado,
  onSuperpoder,
  formas,
  elegidas,
  onForma,
  errores,
  soloLectura = false,
  sinEnlaces = false,
  onConectarWompi,
}: {
  nombre: string;
  catalogo: readonly Superpower[];
  estado: EstadoDelEditor;
  onSuperpoder: (id: string, cambio: Partial<SuperpoderEnEditor>) => void;
  /** Formas de pago del agente; `null` sin Comercio (no hay pregunta de pagos). */
  formas: FormasDePago | null;
  elegidas: FormasElegidas;
  onForma: (metodo: Metodo, encendida: boolean) => void;
  /** `procedures` (ningún superpoder) y los de las formas de pago (`formas`). */
  errores: Record<string, string | undefined>;
  soloLectura?: boolean;
  /** En la bienvenida: «Conectar Wompi» va como texto, porque el panel no se abre hasta terminar el recorrido. */
  sinEnlaces?: boolean;
  /** En Nuevo agente «Conectar Wompi» abre el panel lateral de pagos (HU-UX-34) en lugar de salir de la pantalla. */
  onConectarWompi?: () => void;
}): PreguntaDeLaLista[] {
  const activos = catalogo.filter((p) => estado.superpoderes[p.id]?.activo);
  const quien = nombre || "tu agente";

  const superpoderes: PreguntaDeLaLista = {
    id: "superpoderes",
    titulo: `¿Qué hará ${quien} por tus clientes?`,
    ayuda: "Marca lo que quieres que haga. Viene con lo que recomienda SolversHub para tu tipo de negocio.",
    respuesta: activos.map((p) => p.title).join(" · ") || "Nada marcado",
    puedeContinuar: activos.length > 0,
    contenido: (
      <div className="flex flex-col gap-3">
        <GrupoDeOpciones titulo="Lo que hará tu agente" tituloOculto className="grid gap-3 sm:grid-cols-2">
          {catalogo.map((poder) => {
            const encendido = Boolean(estado.superpoderes[poder.id]?.activo);
            return (
              <TarjetaElegible
                key={poder.id}
                multiple
                nombre={`poder-${poder.id}`}
                valor={poder.id}
                elegida={encendido}
                onElegir={() => onSuperpoder(poder.id, { activo: !encendido })}
                deshabilitada={soloLectura}
                titulo={poder.title}
                ayuda={poder.description || undefined}
                razon={poder.phrases[0] ? `«${poder.phrases[0]}»` : undefined}
                className="w-full"
              />
            );
          })}
        </GrupoDeOpciones>
        <ErrorDeLaPregunta id="habilidades-superpoderes-error" mensaje={errores.procedures} />
      </div>
    ),
  };

  const encendidas = formas ? formas.forms.filter((f) => elegidas[f.method] ?? f.enabled) : [];
  const pagos: PreguntaDeLaLista | null = formas
    ? {
        id: "formas-de-pago",
        titulo: "¿Cómo te pagan tus clientes?",
        ayuda: "El agente solo ofrece las formas que marques. Las cuentas y las instrucciones se registran en Configuración › Pagos.",
        respuesta: encendidas.map((f) => TITULO_DE_FORMA[f.method]).join(" · ") || "Nada marcado",
        puedeContinuar: encendidas.length > 0,
        contenido: (
          <div className="flex flex-col gap-3">
            <GrupoDeOpciones titulo="Formas de pago" tituloOculto className="grid gap-3 sm:grid-cols-3">
              {formas.forms.map((f) => {
                const encendida = elegidas[f.method] ?? f.enabled;
                const disponible = sePuedeEncender(formas, f.method);
                const sinWompi = f.method === "pago_en_linea" && !formas.pago_en_linea_disponible;
                const sinTipo = !disponible && !encendida;
                return (
                  <TarjetaElegible
                    key={f.method}
                    multiple
                    nombre={`forma-${f.method}`}
                    valor={f.method}
                    elegida={encendida}
                    onElegir={() => onForma(f.method, !encendida)}
                    deshabilitada={soloLectura || sinTipo}
                    titulo={TITULO_DE_FORMA[f.method]}
                    ayuda={f.nombres.length > 0 ? f.nombres.join(", ") : undefined}
                    aviso={sinWompi ? "Necesita Wompi" : sinTipo ? f.falta : undefined}
                    className="w-full"
                  />
                );
              })}
            </GrupoDeOpciones>
            {formas.forms.some((f) => f.method === "pago_en_linea") && !formas.pago_en_linea_disponible && (
              <p className="text-sm text-body">
                Para cobrar con link de pago, conecta Wompi.{" "}
                {sinEnlaces ? (
                  "Lo haces después en Configuración › Pagos."
                ) : onConectarWompi ? (
                  <BotonDeAjuste onClick={onConectarWompi}>Conectar Wompi</BotonDeAjuste>
                ) : (
                  <Link className="text-link underline underline-offset-2" href="/configuracion?seccion=pagos">
                    Conectar Wompi
                  </Link>
                )}
              </p>
            )}
            <ErrorDeLaPregunta id="habilidades-formas-error" mensaje={errores.formas} />
          </div>
        ),
      }
    : null;

  return pagos ? [superpoderes, pagos] : [superpoderes];
}

/**
 * La línea del horario en «Opciones avanzadas» de la estación 2 (decisión del dueño, 2026-11-26): solo se lee.
 * Hoy ni la bienvenida ni Nuevo agente preguntan el horario; el agente hereda el del negocio. En Nuevo agente,
 * «Cambiar» lleva a Personalizar › Horario y reglas; en la bienvenida (sin `hrefCambiar`) va como texto, porque el
 * panel no se abre hasta terminar el recorrido (decisión del dueño, 2026-11-26).
 */
export function LineaDelHorario({
  horario,
  delNegocio,
  hrefCambiar,
  onCambiarDelNegocio,
}: {
  horario: HorarioDelAgente | null | undefined;
  delNegocio: string | null;
  hrefCambiar?: string;
  /** Con el horario del negocio, «Cambiar» abre su panel lateral (HU-UX-34); el propio del agente sigue en Personalizar. */
  onCambiarDelNegocio?: () => void;
}) {
  return (
    <div className="flex flex-col gap-1">
      <p className="font-display text-base font-semibold text-headline">Horario</p>
      <p className="text-sm text-body">
        {hrefCambiar && onCambiarDelNegocio && horario?.source !== "agente" ? (
          <>
            {lineaDelHorario(horario, delNegocio)} ·{" "}
            <BotonDeAjuste onClick={onCambiarDelNegocio} ariaLabel="Cambiar el horario del negocio">
              Cambiar
            </BotonDeAjuste>
          </>
        ) : hrefCambiar ? (
          <>
            {lineaDelHorario(horario, delNegocio)} ·{" "}
            <Link href={hrefCambiar} className="text-link underline-offset-2 hover:underline" aria-label="Cambiar el horario en Personalizar">
              Cambiar
            </Link>
          </>
        ) : (
          `${lineaDelHorario(horario, delNegocio).replace(/\.?$/, ".")} Lo cambias después en Personalizar.`
        )}
      </p>
    </div>
  );
}

/** Si algún superpoder encendido no llega al mínimo de frases (sugeridas más propias). */
export function faltanFrasesEn(
  catalogo: readonly Superpower[],
  estado: EstadoDelEditor,
  minFrases: number,
): boolean {
  return catalogo
    .filter((p) => estado.superpoderes[p.id]?.activo)
    .some((p) => frasesDistintas(p, estado.superpoderes[p.id]?.frases ?? []) < minFrases);
}

/**
 * Las frases con que el agente reconoce lo que pide el cliente, en «Opciones avanzadas» de la estación 2
 * (HU-UX-34): ya vienen sugeridas, así que no son una pregunta del camino. La insignia «N frases (mínimo M)» solo
 * sale si faltan. Las propias usan el id `poder-{id}-frase`, que `plegarPendientes` del editor reconoce para sumar
 * lo escrito y no agregado.
 */
export function FrasesDeLosPoderes({
  tipo,
  catalogo,
  estado,
  onSuperpoder,
  minFrases,
  erroresPorPoder,
  registrarPendiente,
  soloLectura = false,
}: {
  tipo: TipoDeNegocio | null | undefined;
  catalogo: readonly Superpower[];
  estado: EstadoDelEditor;
  onSuperpoder: (id: string, cambio: Partial<SuperpoderEnEditor>) => void;
  minFrases: number;
  /** El error de cada superpoder (sus frases), por id. */
  erroresPorPoder: Record<string, string>;
  registrarPendiente?: (id: string) => (pendiente: Pendiente | null) => void;
  soloLectura?: boolean;
}) {
  const activos = catalogo.filter((p) => estado.superpoderes[p.id]?.activo);
  if (activos.length === 0) return null;
  return (
    <section aria-labelledby="habilidades-frases" className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h3 id="habilidades-frases" className="font-display text-base font-semibold text-headline">
          {tituloDeLasFrases(tipo)}
        </h3>
        <p className="text-sm text-body">Con estas frases reconoce lo que quiere el cliente. Ya vienen sugeridas; suma las tuyas si quieres.</p>
      </div>
        {activos.map((poder) => {
          const propiasDelPoder = estado.superpoderes[poder.id]?.frases ?? [];
          const total = frasesDistintas(poder, propiasDelPoder);
          const idLista = `poder-${poder.id}-frase`;
          const idTitulo = `${idLista}-titulo`;
          const idError = `poder-${poder.id}-error`;
          const error = erroresPorPoder[poder.id];
          return (
            <section
              key={poder.id}
              aria-labelledby={idTitulo}
              className="flex flex-col gap-3 rounded-md border border-border-soft bg-bg-deep/40 p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 id={idTitulo} className="font-display text-base font-semibold text-headline">
                  {poder.title}
                </h3>
                {total < minFrases && (
                  <Badge variant="warning">
                    {total} frases (mínimo {minFrases})
                  </Badge>
                )}
              </div>
              {poder.phrases.length > 0 && (
                <ul className="flex flex-wrap gap-2" aria-label={`Frases sugeridas de ${poder.title}`}>
                  {poder.phrases.map((frase) => (
                    <li key={frase} className="rounded-sm border border-border-soft px-2 py-1 text-sm text-body">
                      {frase}
                    </li>
                  ))}
                </ul>
              )}
              {soloLectura ? (
                propiasDelPoder.length > 0 && <p className="text-sm text-body">Tuyas: {propiasDelPoder.join(" · ")}</p>
              ) : (
                <div className="flex flex-col gap-1.5">
                  <label htmlFor={idLista} className="text-sm font-medium text-headline">
                    Tus frases
                  </label>
                  <ListaDeFrases
                    id={idLista}
                    frases={propiasDelPoder}
                    onChange={(lista) => onSuperpoder(poder.id, { frases: lista })}
                    placeholder="Cómo lo pide un cliente tuyo"
                    agregarLabel="Agregar frase"
                    max={MAX_FRASES_PROPIAS}
                    onPendiente={registrarPendiente?.(idLista)}
                    invalido={Boolean(error)}
                    describedBy={error ? idError : undefined}
                  />
                </div>
              )}
              <ErrorDeLaPregunta id={idError} mensaje={error} />
            </section>
          );
        })}
    </section>
  );
}
