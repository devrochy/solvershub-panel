"use client";

import Link from "next/link";
import { AlertCircle } from "lucide-react";

import { BotonDeAjuste } from "@/components/domain/agentes/recorrido/panel-de-ajuste";
import type { PreguntaDeLaLista } from "@/components/domain/agentes/recorrido/pregunta-del-recorrido";
import { GrupoDeOpciones, TarjetaElegible } from "@/components/ui/elegibles";
import type { EstadoDelEditor, SuperpoderEnEditor } from "@/lib/agentes-editor";
import type { Superpower } from "@/lib/api/types";
import { sePuedeEncender, type FormasDePago, type Metodo } from "@/lib/formas-de-pago";
import { lineaDelHorario, type FormasElegidas } from "@/lib/habilidades-de-la-ruta";
import type { HorarioDelAgente } from "@/lib/horario-del-agente";
import { esOpcional } from "@/lib/superpoderes-automaticos";
import { localized, t } from "@/lib/i18n";

/** Los títulos cortos de las formas de pago en la pregunta (tablero `E2-H`). */
const TITULO_DE_FORMA: Record<Metodo, string> = localized(() => ({
  efectivo_contraentrega: t("Cash on delivery"),
  transferencia: t("Bank transfer"),
  pago_en_linea: t("Online payment"),
}));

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
 * Las preguntas de la estación «Cobros», para `ListaDePreguntas`. Solo lo que el dueño decide de verdad (2026-12-22):
 * 1. «¿Cómo te pagan tus clientes?»: solo en Ventas (`formas`), Contra entrega, Transferencia y Pago en línea, que
 *    avisa si falta Wompi. De aquí salen solos los superpoderes de pago (`automaticosAlCrear`);
 * 2. «¿Qué más quieres que haga?»: solo si el catálogo trae algo optativo (hoy, la factura electrónica).
 *
 * Lo que el agente sabe hacer por su tipo («Tomar un pedido», «Agendar una cita»…) no se muestra: siempre va
 * encendido. Sin preguntas, la estación no sale. Lo elegido lo guarda el editor al continuar.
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
  /** El de las formas de pago (`formas`). */
  errores: Record<string, string | undefined>;
  soloLectura?: boolean;
  /** En la bienvenida: «Conectar Wompi» va como texto, porque el panel no se abre hasta terminar el recorrido. */
  sinEnlaces?: boolean;
  /** En Nuevo agente «Conectar Wompi» abre el panel lateral de pagos (HU-UX-34) en lugar de salir de la pantalla. */
  onConectarWompi?: () => void;
}): PreguntaDeLaLista[] {
  const quien = nombre || t("your agent");
  const optativos = catalogo.filter((p) => esOpcional(p.id));
  const sumados = optativos.filter((p) => estado.superpoderes[p.id]?.activo);

  const extras: PreguntaDeLaLista | null = optativos.length > 0
    ? {
        id: "extras",
        titulo: t("What else do you want {quien} to do?", { quien }),
        ayuda: t("It's optional: you can continue without checking anything."),
        respuesta: sumados.map((p) => p.title).join(" · ") || t("Nothing else"),
        contenido: (
          <GrupoDeOpciones titulo={t("In addition to its own work")} tituloOculto className="grid gap-3 sm:grid-cols-2">
            {optativos.map((poder) => {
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
                  className="w-full"
                />
              );
            })}
          </GrupoDeOpciones>
        ),
      }
    : null;

  const encendidas = formas ? formas.forms.filter((f) => elegidas[f.method] ?? f.enabled) : [];
  const pagos: PreguntaDeLaLista | null = formas
    ? {
        id: "formas-de-pago",
        titulo: t("How do your customers pay you?"),
        ayuda: t("The agent only offers the methods you check. Accounts and instructions are set up in Settings › Payments."),
        respuesta: encendidas.map((f) => TITULO_DE_FORMA[f.method]).join(" · ") || t("Nothing checked"),
        puedeContinuar: encendidas.length > 0,
        contenido: (
          <div className="flex flex-col gap-3">
            <GrupoDeOpciones titulo={t("Payment methods")} tituloOculto className="grid gap-3 sm:grid-cols-3">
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
                    aviso={sinWompi ? t("Needs Wompi") : sinTipo ? f.falta : undefined}
                    className="w-full"
                  />
                );
              })}
            </GrupoDeOpciones>
            {formas.forms.some((f) => f.method === "pago_en_linea") && !formas.pago_en_linea_disponible && (
              <p className="text-sm text-body">
                {t("To charge with a payment link, connect Wompi.")}{" "}
                {onConectarWompi ? (
                  <BotonDeAjuste onClick={onConectarWompi}>{t("Connect Wompi")}</BotonDeAjuste>
                ) : sinEnlaces ? (
                  t("You do it later in Settings › Payments.")
                ) : (
                  <Link className="text-link underline underline-offset-2" href="/settings?seccion=pagos">
                    {t("Connect Wompi")}
                  </Link>
                )}
              </p>
            )}
            <ErrorDeLaPregunta id="habilidades-formas-error" mensaje={errores.formas} />
          </div>
        ),
      }
    : null;

  return [pagos, extras].filter((p) => p !== null);
}

/**
 * La línea del horario en «Opciones avanzadas» de «Revisar y publicar»: solo se lee. El agente hereda el del negocio.
 * «Cambiar» abre el panel lateral del horario del negocio; con horario propio, va a Personalizar › Horario y reglas. En
 * la bienvenida (sin `hrefCambiar`) va como texto, porque el panel no se abre hasta terminar el recorrido.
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
      <p className="font-display text-base font-semibold text-headline">{t("Business hours")}</p>
      <p className="text-sm text-body">
        {onCambiarDelNegocio && horario?.source !== "agente" ? (
          <>
            {lineaDelHorario(horario, delNegocio)} ·{" "}
            <BotonDeAjuste onClick={onCambiarDelNegocio} ariaLabel={t("Change business hours")}>
              {t("Change")}
            </BotonDeAjuste>
          </>
        ) : hrefCambiar ? (
          <>
            {lineaDelHorario(horario, delNegocio)} ·{" "}
            <Link href={hrefCambiar} className="text-link underline-offset-2 hover:underline" aria-label={t("Change business hours in Customize")}>
              {t("Change")}
            </Link>
          </>
        ) : (
          t("{replace} You can change it later in Customize.", { replace: lineaDelHorario(horario, delNegocio).replace(/\.?$/, ".") })
        )}
      </p>
    </div>
  );
}
