"use client";

import { useId, useState } from "react";
import { Pencil } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { agentMeta } from "@/components/domain/agent-icon";
import { CelularDeVistaPrevia } from "@/components/domain/agentes/recorrido/celular-de-vista-previa";
import { NombreSugerido } from "@/components/domain/agentes/recorrido/nombre-sugerido";
import { OpcionesAvanzadas } from "@/components/domain/agentes/recorrido/opciones-avanzadas";
import { BotonDeAjuste, cargarAjuste, PanelDeAjuste, type Ajuste } from "@/components/domain/agentes/recorrido/panel-de-ajuste";
import {
  ListaDePreguntas,
  textoDeFaltan,
  type PreguntaDeLaLista,
} from "@/components/domain/agentes/recorrido/pregunta-del-recorrido";
import { RecorridoDelAgente } from "@/components/domain/agentes/recorrido/recorrido-del-agente";
import { AvisoLimiteDePlan } from "@/components/domain/aviso-limite-de-plan";
import { useConfirm } from "@/components/ui/confirm";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { GrupoDeOpciones, TarjetaElegible } from "@/components/ui/elegibles";
import { Field } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { FormFeedback } from "@/components/ui/form-feedback";
import { Textarea } from "@/components/ui/textarea";
import {
  cuerpoDeCreacion,
  elegirTipo,
  estadoRecomendado,
  nombreSugeridoDe,
  tipoDeAgenteDe,
  ocupadoDe,
  sePuedeElegir,
  textoDeOcupado,
  type AgenteDelNegocio,
  type EstadoDelAsistente,
  type Ocupado,
} from "@/lib/agente-asistente";
import { negocioDesdeIdentidad, type NegocioDelEditor } from "@/lib/agentes-editor";
import type { AgentTemplate } from "@/lib/api/types";
import { esLimiteDePlan } from "@/lib/plan-limite";
import { ESTACIONES_DE_NUEVO_AGENTE, errorDelNombre, estacionesDelTipo, ideasDeNombre } from "@/lib/ruta-de-lanzamiento";
import { rutaDePersonalizar } from "@/lib/rutas-de-agente";
import { useAction } from "@/lib/use-action";
import { tipoDeChatDe } from "@/lib/vista-previa";
import { quoted, t } from "@/lib/i18n";

/** Ids de pasos del guion que no son preguntas de opción (los toma el propio recorrido). */
const PROPIOS = new Set(["tipo", "nombre", "contenido", "revisar", "datos", "cargado", "probar"]);

/** La línea visible de «Opciones avanzadas» de la estación 1 en Nuevo agente (decisión del dueño, 2026-11-26). */
export const AVANZADAS_DE_NUEVO_AGENTE = () => t("Reply length, tone of voice, and what the agent is for.");

/**
 * Nuevo agente, estación 1 de la ruta de lanzamiento (HU-AOS-86 y HU-UX-27, tablero `E1-E-nuevo`): Tipo, con dos
 * preguntas una a la vez, «¿Qué hará tu agente?» y «¿Cómo se llama?». Todo llega con lo recomendado: el primer
 * tipo libre, el guion con su `Question.default` y el nombre sugerido del tipo («Tomás» en Agenda). En «Opciones
 * avanzadas» van las preguntas de opción del guion (hoy, el largo de las respuestas), el tono de voz del negocio
 * (solo se ve: se cambia en Configuración, porque es de todos los agentes) y «Para qué sirve». Los tipos que el negocio ya tiene se avisan en la tarjeta antes de crear: con
 * un agente activo, «Editar a {nombre}»; con uno archivado, «Desarchívalo». «Crear a {nombre} y seguir»
 * crea el borrador con `from-script` y sigue en el editor en modo crear, en la primera estación que ese tipo tenga.
 * El 409 `key_taken` queda como red de seguridad por si otro usuario creó el tipo mientras tanto.
 */
export function NuevoAgente({
  plantillas,
  negocio: negocioInicial,
  agentes = [],
}: {
  plantillas: AgentTemplate[];
  negocio: NegocioDelEditor;
  /** Los agentes del negocio (`/admin/agents/overview`), para saber qué tipos están ocupados. */
  agentes?: readonly AgenteDelNegocio[];
}) {
  const id = useId();
  const router = useRouter();
  // La voz del negocio se cambia en un panel lateral (HU-UX-34) y la línea se actualiza al cerrarlo.
  const [negocio, setNegocio] = useState(negocioInicial);
  const [ajuste, setAjuste] = useState<Ajuste | null>(null);
  async function alCerrarAjuste(cerrado: Ajuste) {
    setAjuste(null);
    try {
      const nuevo = await cargarAjuste(cerrado === "voz" ? "voz" : "horario");
      if (nuevo.ajuste === "voz" || nuevo.ajuste === "horario") setNegocio(negocioDesdeIdentidad(negocio.nombre, nuevo.identity));
    } catch {
      // Sin lectura nueva se queda la voz que había.
    }
  }
  const confirm = useConfirm();
  const { run, pending } = useAction({ refresh: false });
  const desarchivar = useAction({ refresh: false });
  const [estado, setEstado] = useState<EstadoDelAsistente>(() => estadoRecomendado(plantillas, agentes));
  const [tiposAbierto, setTiposAbierto] = useState(false);
  const [descripcion, setDescripcion] = useState("");
  const [error, setError] = useState<string | null>(null);
  // El 409 `key_taken` de una carrera: el tipo que ya existe y su agente.
  const [existente, setExistente] = useState<{ texto: string; ocupado: Ocupado | null } | null>(null);
  const [limite, setLimite] = useState<string | null>(null);
  const [abierta, setAbierta] = useState(0);
  const [avanzadasAbiertas, setAvanzadasAbiertas] = useState(false);

  const plantilla = plantillas.find((p) => p.key === estado.plantilla) ?? null;
  const preguntas = (plantilla?.questions ?? []).filter((q) => q.type === "option" && !PROPIOS.has(q.id));
  const tipo = tipoDeAgenteDe(plantilla?.key);
  const estaciones = estacionesDelTipo(ESTACIONES_DE_NUEVO_AGENTE, tipo);
  const nombre = estado.nombre.trim();
  const sugerido = plantilla ? nombreSugeridoDe(plantilla) : "";

  function elegir(key: string) {
    const elegida = plantillas.find((p) => p.key === key);
    if (!elegida || !sePuedeElegir(elegida, agentes)) return;
    // El nombre sigue al tipo mientras el dueño no lo haya cambiado (vacío o el sugerido del tipo anterior).
    const tocado = nombre !== "" && nombre !== sugerido;
    setEstado({ ...elegirTipo(elegida), nombre: tocado ? estado.nombre : nombreSugeridoDe(elegida) });
    setError(null);
    setExistente(null);
  }

  function validar(): string | null {
    if (!plantilla) return t("Select the agent type.");
    if (!plantilla.available) return t("This agent type isn't available on your service right now.");
    const delNombre = errorDelNombre(estado.nombre);
    if (delNombre) return delNombre;
    const sinRespuesta = preguntas.find((q) => !q.options.some((o) => o.id === estado.respuestas[q.id]));
    return sinRespuesta ? t("Choose an option under “{text}”.", { text: sinRespuesta.text }) : null;
  }

  async function crear() {
    const problema = validar();
    setError(problema);
    // Las preguntas del guion viven en «Opciones avanzadas»: se abre si falta una.
    if (problema && plantilla && preguntas.some((q) => problema.includes(quoted(q.text)))) setAvanzadasAbiertas(true);
    if (problema || !plantilla) return;
    setExistente(null);
    setLimite(null);
    await run(async () => {
      const res = await fetch("/api/agent-editor/from-script", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cuerpoDeCreacion(estado, plantilla)),
      });
      const json = (await res.json().catch(() => ({}))) as {
        agentId?: string;
        error?: string;
        code?: string;
        fields?: Record<string, string>;
      };
      if (!res.ok || !json.agentId) {
        if (json.code === "key_taken") {
          // Red de seguridad: el mismo aviso de la tarjeta, con el agente que ya ocupa el tipo. Si la carrera
          // la gana la restricción única de la base, la API no trae el id: va el texto sin enlace.
          const agenteId = json.fields?.agent_id;
          const delNegocio = agenteId ? agentes.find((a) => a.id === agenteId) : undefined;
          const ocupado: Ocupado | null = agenteId
            ? { id: agenteId, nombre: delNegocio?.name || plantilla.name, archivado: delNegocio?.status === "archived" }
            : null;
          const texto = textoDeOcupado(plantilla.name, ocupado?.archivado ?? false);
          setExistente({ texto, ocupado });
          setError(null);
          setLimite(null);
          return { ok: false, status: res.status, error: texto };
        }
        setLimite(esLimiteDePlan(json.code) ? (json.error ?? t("You've reached your plan's agent limit.")) : null);
        const mensaje = Object.entries(json.fields ?? {}).find(([k]) => k !== "agent_id")?.[1];
        setError(mensaje ?? null);
        return { ok: false, status: res.status, error: json.error ?? t("Couldn't create the agent.") };
      }
      if (descripcion.trim()) {
        // `from-script` no recibe la descripción: va aparte. Si falla, el borrador ya existe y se edita en Personalizar.
        await fetch(`/api/agent-editor/${json.agentId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: nombre, description: descripcion.trim() }),
        }).catch(() => null);
      }
      // Sigue en el editor en modo crear, que abre en la primera estación que este tipo tenga.
      router.push(rutaDePersonalizar(json.agentId, { paso: "habilidades", modo: "crear" }));
      return { ok: true, success: t("Draft of {nombre} created.", { nombre }) };
    });
  }

  /** «Desarchívalo»: el mismo PATCH que «Reactivar» de la ficha; si sale bien, va a la ficha del agente. */
  async function desarchivarAgente(ocupado: Ocupado) {
    const ok = await confirm({
      title: t("Unarchive {nombre}?", { nombre: ocupado.nombre }),
      description: t("It can be edited and published again. To have it serve customers, add it to a connection."),
      confirmLabel: t("Unarchive"),
      destructive: false,
    });
    if (!ok) return;
    await desarchivar.run(async () => {
      const res = await fetch(`/api/agent-editor/${ocupado.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "active" }),
      });
      if (!res.ok) {
        const json = (await res.json().catch(() => ({}))) as { error?: string };
        return { ok: false, status: res.status, error: json.error || t("Couldn't unarchive the agent.") };
      }
      router.push(`/agents/${ocupado.id}`);
      return { ok: true, success: t("You unarchived {nombre}.", { nombre: ocupado.nombre }) };
    });
  }

  function accionDeOcupado(ocupado: Ocupado) {
    return ocupado.archivado ? (
      <button
        type="button"
        className="font-medium text-link underline underline-offset-2 disabled:opacity-50"
        onClick={() => void desarchivarAgente(ocupado)}
        disabled={desarchivar.pending}
      >
        {t("Unarchive it")}
      </button>
    ) : (
      <Link className="font-medium text-link underline underline-offset-2" href={`/agents/${ocupado.id}/customize`}>
        {t("Edit {nombre}||a", { nombre: ocupado.nombre })}
      </Link>
    );
  }

  const quien = nombre || t("your agent");
  const TipoIcono = agentMeta(plantilla?.key ?? "", plantilla?.name ?? "").icon;
  const tipos = (
    <GrupoDeOpciones titulo={t("Agent type")} tituloOculto unica className="grid gap-3 sm:grid-cols-2">
      {plantillas.map((p) => {
        const ocupado = ocupadoDe(p.key, agentes);
        const Icono = agentMeta(p.key, p.name).icon;
        const nota = ocupado
          ? textoDeOcupado(p.name, ocupado.archivado)
          : !p.available
            ? t("It's not on your service right now. Ask SolversHub for it.")
            : undefined;
        return (
          <TarjetaElegible
            key={p.key}
            nombre={`${id}-tipo`}
            valor={p.key}
            elegida={estado.plantilla === p.key}
            onElegir={(key) => {
              elegir(key);
              setTiposAbierto(false);
            }}
            onReelegir={() => setTiposAbierto(false)}
            titulo={p.name}
            ayuda={p.description}
            icono={<Icono className="h-5 w-5" />}
            baldosa
            deshabilitada={Boolean(nota)}
            nota={nota}
            accion={ocupado ? accionDeOcupado(ocupado) : undefined}
          />
        );
      })}
    </GrupoDeOpciones>
  );
  const lista: PreguntaDeLaLista[] = [
    {
      id: "tipo",
      titulo: t("Select the agent type"),
      ayuda: t("Each type already knows how to do its job. We only ask you what's different about your business."),
      respuesta: plantilla?.name ?? t("Not chosen"),
      puedeContinuar: Boolean(plantilla?.available),
      contenido: (
        <Dialog open={tiposAbierto} onOpenChange={setTiposAbierto}>
          <div className="flex flex-wrap items-center gap-3">
            {plantilla && (
              <div className="flex min-w-0 items-center gap-3 rounded-lg border border-border bg-surface px-3 py-2">
                <TipoIcono className="h-5 w-5 shrink-0 text-brand" aria-hidden />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-headline">{plantilla.name}</p>
                  <p className="text-xs text-text-soft">{plantilla.description}</p>
                </div>
              </div>
            )}
            <DialogTrigger asChild>
              <Button variant="outline" size="sm">
                <Pencil className="h-4 w-4" aria-hidden />
                {plantilla ? t("Change agent type") : t("Select agent type")}
              </Button>
            </DialogTrigger>
          </div>
          <DialogContent
            title={t("Select the agent type")}
            description={t("Each type comes with its own script. You can create the others later.")}
            className="max-w-2xl"
          >
            {tipos}
          </DialogContent>
        </Dialog>
      ),
    },
    {
      id: "nombre",
      titulo: t("What's its name?"),
      ayuda: t("A person's name makes the conversation feel personal."),
      respuesta: nombre || t("Unnamed"),
      puedeContinuar: errorDelNombre(estado.nombre) === null,
      contenido: (
        <NombreSugerido
          valor={estado.nombre}
          onCambiar={(n) => setEstado({ ...estado, nombre: n })}
          ideas={ideasDeNombre(sugerido, tipo, 3)}
          etiqueta={t("Agent name")}
        />
      ),
    },
  ];
  const faltan = lista.length - abierta;
  return (
    <RecorridoDelAgente
      disposicion="ruta"
      pasos={estaciones}
      actual="tipo"
      modo="en-orden"
      etiquetaDePasos={t("Steps to create the agent")}
      pregunta={t("New agent")}
      nivelDePregunta="h1"
      bajada={t("Two questions.")}
      queSigue={t("Next: {titulo}.", { titulo: estaciones[1].titulo })}
      estado={faltan > 0 ? textoDeFaltan(faltan) : undefined}
      dentroDelPanel
      principal={{
        texto: nombre ? t("Create {nombre} and continue", { nombre }) : t("Create and continue"),
        onClick: () => void crear(),
        cargando: pending,
        deshabilitado: pending || faltan > 0,
      }}
      celular={<CelularDeVistaPrevia tipo={tipoDeChatDe(plantilla?.key)} estacion="tipo" agente={quien} negocio={negocio.nombre} />}
    >
      <div className="flex flex-col gap-6">
        <ListaDePreguntas preguntas={lista} abierta={abierta} onAbrir={setAbierta} />
        <OpcionesAvanzadas descripcion={AVANZADAS_DE_NUEVO_AGENTE()} abierta={avanzadasAbiertas}>
          {preguntas.map((q) => (
            <GrupoDeOpciones key={q.id} titulo={q.text} ayuda={q.help || undefined} unica className="grid gap-3 sm:grid-cols-3">
              {q.options.map((o) => (
                <TarjetaElegible
                  key={o.id}
                  nombre={`${id}-pregunta-${q.id}`}
                  valor={o.id}
                  elegida={estado.respuestas[q.id] === o.id}
                  onElegir={(valor) => setEstado({ ...estado, respuestas: { ...estado.respuestas, [q.id]: valor } })}
                  titulo={o.text}
                  razon={o.help || undefined}
                  className="w-full"
                />
              ))}
            </GrupoDeOpciones>
          ))}
          <div className="flex flex-col gap-1">
            <p className="font-display text-base font-semibold text-headline">{t("Tone of voice")}</p>
            <p className="text-sm text-body">
              {negocio.resumenDeVoz ?? t("We couldn't read your business's voice.")}{" "}
              <BotonDeAjuste onClick={() => setAjuste("voz")} ariaLabel={t("Change the business's tone of voice")}>
                {t("Change")}
              </BotonDeAjuste>
            </p>
            <p className="text-sm text-text-soft">{t("It's your business's voice: all your agents use it.")}</p>
          </div>
          <Field label={t("What it's for")} htmlFor={`${id}-descripcion`} help={t("A sentence for your team. Customers don't see it. It's optional.")}>
            <Textarea
              id={`${id}-descripcion`}
              value={descripcion}
              maxLength={1000}
              rows={2}
              onChange={(e) => setDescripcion(e.target.value)}
            />
          </Field>
        </OpcionesAvanzadas>
        <FormFeedback error={error ?? undefined} />
        {existente && (
          <p role="alert" className="flex flex-wrap items-center gap-x-2 text-sm text-body">
            {existente.texto} {existente.ocupado && accionDeOcupado(existente.ocupado)}
          </p>
        )}
        {limite && <AvisoLimiteDePlan mensaje={limite} />}
      </div>
      <PanelDeAjuste ajuste={ajuste} onCerrar={(cerrado) => void alCerrarAjuste(cerrado)} />
    </RecorridoDelAgente>
  );
}
