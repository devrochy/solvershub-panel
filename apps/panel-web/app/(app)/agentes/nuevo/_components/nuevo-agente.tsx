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
import { AvisoDeRequisitos } from "@/components/domain/aviso-de-requisitos";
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
  tipoDeLaPlantilla,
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
import { ESTACIONES_DE_NUEVO_AGENTE, errorDelNombre, ideasDeNombre } from "@/lib/ruta-de-lanzamiento";
import { rutaDePersonalizar } from "@/lib/rutas-de-agente";
import { useAction } from "@/lib/use-action";
import { tipoDeChatDe } from "@/lib/vista-previa";

/** Ids de pasos del guion que no son preguntas de opción (los toma el propio recorrido). */
const PROPIOS = new Set(["tipo", "nombre", "contenido", "revisar", "datos", "cargado", "probar"]);

/** La línea visible de «Opciones avanzadas» de la estación 1 en Nuevo agente (decisión del dueño, 2026-11-26). */
export const AVANZADAS_DE_NUEVO_AGENTE = "Largo de las respuestas, tono de voz y para qué sirve el agente.";

/**
 * Nuevo agente, estación 1 de la ruta de lanzamiento (HU-AOS-86 y HU-UX-27, tablero `E1-E-nuevo`): Tipo, con dos
 * preguntas una a la vez, «¿Qué hará tu agente?» y «¿Cómo se llama?». Todo llega con lo recomendado: el primer
 * tipo libre, el guion con su `Question.default` y el nombre sugerido del tipo («Tomás» en Agenda). En «Opciones
 * avanzadas» van las preguntas de opción del guion (hoy, el largo de las respuestas), el tono de voz del negocio
 * (solo se ve: se cambia en Configuración, porque es de todos los agentes) y «Para qué sirve». Los tipos que el negocio ya tiene se avisan en la tarjeta antes de crear: con
 * un agente activo, «Editar a {nombre}»; con uno archivado, «Desarchívalo». «Crear a {nombre} y seguir»
 * crea el borrador con `from-script` y sigue en Habilidades (estación 2, en el editor en modo crear).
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
  const tipo = tipoDeLaPlantilla(plantilla?.key);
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
    if (!plantilla) return "Selecciona el tipo de agente.";
    if (!plantilla.available) return "Este tipo de agente no está disponible en tu servicio por ahora.";
    const delNombre = errorDelNombre(estado.nombre);
    if (delNombre) return delNombre;
    const sinRespuesta = preguntas.find((q) => !q.options.some((o) => o.id === estado.respuestas[q.id]));
    return sinRespuesta ? `Elige una opción en «${sinRespuesta.text}».` : null;
  }

  async function crear() {
    const problema = validar();
    setError(problema);
    // Las preguntas del guion viven en «Opciones avanzadas»: se abre si falta una.
    if (problema && plantilla && preguntas.some((q) => problema.includes(`«${q.text}»`))) setAvanzadasAbiertas(true);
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
        setLimite(esLimiteDePlan(json.code) ? (json.error ?? "Llegaste al tope de agentes de tu plan.") : null);
        const mensaje = Object.entries(json.fields ?? {}).find(([k]) => k !== "agent_id")?.[1];
        setError(mensaje ?? null);
        return { ok: false, status: res.status, error: json.error ?? "No se pudo crear el agente." };
      }
      if (descripcion.trim()) {
        // `from-script` no recibe la descripción: va aparte. Si falla, el borrador ya existe y se edita en Personalizar.
        await fetch(`/api/agent-editor/${json.agentId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: nombre, description: descripcion.trim() }),
        }).catch(() => null);
      }
      // Estación 2 de 5: Habilidades, en el editor en modo crear.
      router.push(rutaDePersonalizar(json.agentId, { paso: "habilidades", modo: "crear" }));
      return { ok: true, success: `Borrador de ${nombre} creado. Sigue con sus habilidades.` };
    });
  }

  /** «Desarchívalo»: el mismo PATCH que «Reactivar» de la ficha; si sale bien, va a la ficha del agente. */
  async function desarchivarAgente(ocupado: Ocupado) {
    const ok = await confirm({
      title: `¿Desarchivar a ${ocupado.nombre}?`,
      description: "Vuelve a poder editarse y publicarse. Para que atienda, agrégalo a una conexión.",
      confirmLabel: "Desarchivar",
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
        return { ok: false, status: res.status, error: json.error || "No se pudo desarchivar el agente." };
      }
      router.push(`/agentes/${ocupado.id}`);
      return { ok: true, success: `Desarchivaste a ${ocupado.nombre}.` };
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
        Desarchívalo
      </button>
    ) : (
      <Link className="font-medium text-link underline underline-offset-2" href={`/agentes/${ocupado.id}/personalizar`}>
        Editar a {ocupado.nombre}
      </Link>
    );
  }

  const quien = nombre || "tu agente";
  const TipoIcono = agentMeta(plantilla?.key ?? "", plantilla?.name ?? "").icon;
  const tipos = (
    <GrupoDeOpciones titulo="Tipo de agente" tituloOculto unica className="grid gap-3 sm:grid-cols-2">
      {plantillas.map((p) => {
        const ocupado = ocupadoDe(p.key, agentes);
        const Icono = agentMeta(p.key, p.name).icon;
        const nota = ocupado
          ? textoDeOcupado(p.name, ocupado.archivado)
          : !p.available
            ? "No está en tu servicio por ahora. Pídelo a SolversHub."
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
      titulo: "Selecciona el tipo de agente",
      ayuda: "Cada tipo trae su propio guion y activa las habilidades que necesita; las ajustas en el siguiente paso.",
      respuesta: plantilla?.name ?? "Sin elegir",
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
                {plantilla ? "Cambiar tipo de agente" : "Seleccionar tipo de agente"}
              </Button>
            </DialogTrigger>
          </div>
          <DialogContent
            title="Selecciona el tipo de agente"
            description="Cada tipo trae su propio guion. Puedes crear los demás después."
            className="max-w-2xl"
          >
            {tipos}
          </DialogContent>
        </Dialog>
      ),
    },
    {
      id: "nombre",
      titulo: "¿Cómo se llama?",
      ayuda: "Un nombre de persona hace que la conversación se sienta cercana.",
      respuesta: nombre || "Sin nombre",
      puedeContinuar: errorDelNombre(estado.nombre) === null,
      contenido: (
        <NombreSugerido
          valor={estado.nombre}
          onCambiar={(n) => setEstado({ ...estado, nombre: n })}
          ideas={ideasDeNombre(sugerido, tipo, 3)}
          etiqueta="Nombre del agente"
        />
      ),
    },
  ];
  const faltan = lista.length - abierta;
  return (
    <RecorridoDelAgente
      disposicion="ruta"
      pasos={ESTACIONES_DE_NUEVO_AGENTE}
      actual="tipo"
      modo="en-orden"
      etiquetaDePasos="Pasos para crear el agente"
      pregunta="Nuevo agente"
      nivelDePregunta="h1"
      bajada="Dos preguntas."
      queSigue="Sigue: Habilidades."
      estado={faltan > 0 ? textoDeFaltan(faltan) : undefined}
      dentroDelPanel
      principal={{
        texto: nombre ? `Crear a ${nombre} y seguir` : "Crear y seguir",
        onClick: () => void crear(),
        cargando: pending,
        deshabilitado: pending || faltan > 0,
      }}
      celular={<CelularDeVistaPrevia tipo={tipoDeChatDe(plantilla?.key)} estacion="tipo" agente={quien} negocio={negocio.nombre} />}
    >
      <div className="flex flex-col gap-6">
        <ListaDePreguntas preguntas={lista} abierta={abierta} onAbrir={setAbierta} />
        {plantilla && (
          <AvisoDeRequisitos
            requisitos={plantilla.requirements}
            titulo="Puedes crearlo, pero tu agente no funcionará del todo hasta que configures:"
          />
        )}
        <OpcionesAvanzadas descripcion={AVANZADAS_DE_NUEVO_AGENTE} abierta={avanzadasAbiertas}>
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
            <p className="font-display text-base font-semibold text-headline">Tono de voz</p>
            <p className="text-sm text-body">
              {negocio.resumenDeVoz ?? "No pudimos leer la voz de tu negocio."}{" "}
              <BotonDeAjuste onClick={() => setAjuste("voz")} ariaLabel="Cambiar el tono de voz del negocio">
                Cambiar
              </BotonDeAjuste>
            </p>
            <p className="text-sm text-text-soft">Es la voz de tu negocio: la usan todos tus agentes.</p>
          </div>
          <Field label="Para qué sirve" htmlFor={`${id}-descripcion`} help="Una frase para tu equipo. Los clientes no la ven. Es opcional.">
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
