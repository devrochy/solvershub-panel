"use client";

import Link from "next/link";
import { AlertCircle, ArrowDown, ArrowUp, Plus, X } from "lucide-react";

import { FormFeedback } from "@/components/ui/form-feedback";
import { ListaDeFrases } from "@/components/ui/lista-de-frases";
import { AvisoDeRequisitos } from "@/components/domain/aviso-de-requisitos";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { InputNumero } from "@/components/ui/input-numero";
import { RadioGroup } from "@/components/ui/radio-group";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  ALCANCES_DE_MEMORIA,
  MAX_FRASES_PROPIAS,
  frasesDistintas,
  idDeSeccion,
  nombreDeSuperpoder,
  superpoderesFueraDelEnfoque,
  type AccionDelFlujo,
  type Errores,
  type EstadoDelEditor,
  type FlujoDelAgente,
} from "@/lib/agentes-editor";
import type { PublishTarget, Requirement, Superpower } from "@/lib/api/types";
import {
  destinoElegible,
  motivoNoElegible,
  sinConexionRestringida,
  TEXTO_SIN_CONEXION_RESTRINGIDA,
} from "@/lib/asistente-personal";
import { erroresDeAcciones } from "@/lib/referencias-retiradas";
import { MAX_FRAGMENTOS, MODOS, type ConocimientoEnEditor, type ModoDeBusqueda } from "@/lib/conocimiento";
import type { Pendiente } from "@/lib/frases-pendientes";
import { canalLabel, habilidadLabel } from "@/lib/labels";
import { nombreDeAccion } from "@/lib/grupos-de-acciones";
import { ETIQUETA_DE_BLOQUE, type BloqueConEstado } from "@/lib/guion-reglas";
import type { Automaticos } from "@/lib/superpoderes-automaticos";
import { agruparPorDominio } from "@/lib/superpoderes-por-dominio";
import { cn } from "@/lib/utils";
import { t as texto, tr } from "@/lib/i18n";

type Cambiar = (cambio: Partial<EstadoDelEditor>) => void;
/** Enlaza una lista de frases (por su id) con el texto pendiente del editor (`usePendientes`). */
type RegistrarPendiente = (id: string) => (pendiente: Pendiente | null) => void;

/** Error de un campo que no es un control único (listas, grupos): con ícono y `id` para describirlo. */
function ErrorDeCampo({ id, mensaje }: { id: string; mensaje?: string }) {
  if (!mensaje) return null;
  return (
    <p id={id} role="alert" className="flex items-start gap-1.5 text-sm text-status-danger-fg">
      <AlertCircle aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
      {mensaje}
    </p>
  );
}

function Avanzado({ children, titulo = texto("Advanced options") }: { children: React.ReactNode; titulo?: string }) {
  return (
    <details className="rounded-md border border-border-soft px-4 py-3">
      <summary className="cursor-pointer text-sm font-medium text-headline">{titulo}</summary>
      <div className="mt-4 flex flex-col gap-4">{children}</div>
    </details>
  );
}

// ------------------------------------------------------------------ 1. identidad
export function PasoIdentidad({
  estado,
  cambiar,
  errores,
}: {
  estado: EstadoDelEditor;
  cambiar: Cambiar;
  errores: Errores;
}) {
  return (
    <div className="flex max-w-xl flex-col gap-4">
      <Field label={texto("Name")} htmlFor="agente-nombre" required error={errores.name}>
        <Input id="agente-nombre" value={estado.nombre} maxLength={120} onChange={(e) => cambiar({ nombre: e.target.value })} />
      </Field>
      <Field
        label={texto("What it's for")}
        htmlFor="agente-descripcion"
        help={texto("A phrase for your team. Customers don't see it.")}
        error={errores.description}
      >
        <Textarea
          id="agente-descripcion"
          value={estado.descripcion}
          maxLength={1000}
          rows={2}
          onChange={(e) => cambiar({ descripcion: e.target.value })}
        />
      </Field>
    </div>
  );
}

// ------------------------------------------------------------------ 2. cómo habla
export function PasoVoz({
  estado,
  cambiar,
  errores,
  registrarPendiente,
  vozDelNegocio,
}: {
  estado: EstadoDelEditor;
  cambiar: Cambiar;
  errores: Errores;
  registrarPendiente?: RegistrarPendiente;
  /** «Cercano · calidez 4 · pocos emojis»: la voz que el negocio fijó en Configuración. */
  vozDelNegocio: string | null;
}) {
  return (
    <div className="flex max-w-xl flex-col gap-6">
      <div className="flex flex-col gap-1 rounded-md border border-border-soft bg-surface p-4">
        <p className="text-sm font-medium text-headline">{texto("Your business's voice")}</p>
        <p className="text-sm text-body">
          {vozDelNegocio ?? texto("We couldn't read your business's voice.")}{" "}
          <Link href="/settings?seccion=voz" className="text-link underline-offset-2 hover:underline">
            {texto("Change in Settings")}
          </Link>
        </p>
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor="agente-prohibidas" className="text-sm font-medium text-headline">
          {texto("Phrases the agent never says")}
        </label>
        <ListaDeFrases
          id="agente-prohibidas"
          frases={estado.frasesProhibidas}
          onChange={(frasesProhibidas) => cambiar({ frasesProhibidas })}
          placeholder={texto("For example: I'll give it to you for free")}
          agregarLabel={texto("Add phrase")}
          max={100}
          onPendiente={registrarPendiente?.("agente-prohibidas")}
          invalido={Boolean(errores["persona.forbiddenPhrases"])}
          describedBy={errores["persona.forbiddenPhrases"] ? "agente-prohibidas-error" : undefined}
        />
        <ErrorDeCampo id="agente-prohibidas-error" mensaje={errores["persona.forbiddenPhrases"]} />
      </div>
      <Avanzado>
        <Field
          label={texto("Maximum length of each reply (characters)")}
          htmlFor="agente-largo"
          help={texto("0 = no limit. If it goes over, the agent tries again with a shorter one.")}
          error={errores["persona.maxLength"]}
        >
          <InputNumero
            id="agente-largo"
            min={0}
            max={10000}
            value={estado.largoMaximo}
            onValueChange={(largoMaximo) => cambiar({ largoMaximo })}
            className="max-w-40"
          />
        </Field>
      </Avanzado>
    </div>
  );
}

// ------------------------------------------------------------------ 3. horario y reglas
export function PasoReglas({
  horario,
  motivos,
  horarioDelAgente,
}: {
  horario: string | null;
  motivos: string[] | null;
  /** HU-AOS-82: el bloque para que este agente tenga su propio horario. */
  horarioDelAgente?: React.ReactNode;
}) {
  return (
    <div className="flex max-w-xl flex-col gap-4">
      <p className="rounded-md bg-status-info-bg px-3 py-2 text-sm text-status-info-fg">
        {horarioDelAgente
          ? texto("When to hand off to a person applies to the whole business. So do business hours, unless this agent has its own.")
          : texto("Business hours and when to hand off to a person apply to the whole business: they cover all your agents.")}
      </p>
      {horarioDelAgente}
      <dl className="flex flex-col gap-3 rounded-md border border-border-soft bg-surface p-4 text-sm">
        <div className="flex flex-col gap-0.5">
          <dt className="text-text-soft">{texto("Your team handles it")}</dt>
          <dd className="text-headline">{horario === null ? texto("We couldn't read the business hours.") : horario || texto("No schedule set")}</dd>
        </div>
        <div className="flex flex-col gap-0.5">
          <dt className="text-text-soft">{texto("Hand off to a person if")}</dt>
          <dd className="text-headline">
            {motivos === null ? texto("We couldn't read the rules.") : motivos.length ? motivos.join(", ") : texto("No rules yet")}
          </dd>
        </div>
      </dl>
      <p className="text-sm text-text-soft">
        {tr("Your agent replies 24 hours a day; business hours tell it when your team can help. <0>Change in Settings</0>", {}, [(dentro) => <Link href="/settings?seccion=horario" className="text-link underline-offset-2 hover:underline">{dentro}</Link>])}
      </p>
    </div>
  );
}

// ------------------------------------------------------------------ 4. habilidades: superpoderes
export function PasoSuperpoderes({
  estado,
  cambiar,
  errores,
  erroresPorPoder,
  catalogo,
  minFrases,
  requisitos = [],
  registrarPendiente,
  nombreDeHabilidad = habilidadLabel,
  interruptor = false,
  soloLectura = false,
  automaticos = {},
}: {
  estado: EstadoDelEditor;
  cambiar: Cambiar;
  errores: Errores;
  erroresPorPoder: Record<string, string>;
  catalogo: Superpower[];
  minFrases: number;
  requisitos?: Requirement[];
  registrarPendiente?: RegistrarPendiente;
  /** Nombre legible del pack de origen (`Superpower.skill`), para «De la habilidad …» (HU-UX-09). */
  nombreDeHabilidad?: (skill: string) => string;
  /** Interruptor en lugar de casilla: la pestaña Superpoderes de la ficha (HU-UX-09). */
  interruptor?: boolean;
  /** Sin permiso de edición: se ve qué tiene, sin cambiarlo. */
  soloLectura?: boolean;
  /** Los que activa el servidor (fase 3): no llevan interruptor, se listan en «Avanzado» con su estado. */
  automaticos?: Automaticos;
}) {
  function poner(id: string, cambio: Partial<{ activo: boolean; frases: string[] }>) {
    const actual = estado.superpoderes[id] ?? { activo: false, frases: [] };
    cambiar({ superpoderes: { ...estado.superpoderes, [id]: { ...actual, ...cambio } } });
  }
  const fuera = superpoderesFueraDelEnfoque(estado, catalogo);
  const manuales = catalogo.filter((p) => !automaticos[p.id]);
  const delServidor = catalogo.filter((p) => automaticos[p.id]);
  if (catalogo.length === 0 && fuera.length === 0) {
    return <p className="text-sm text-body">{texto("Your business doesn't have any skills with active superpowers yet.")}</p>;
  }
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-body">
        {texto("Check what this agent knows how to do. Each superpower needs at least {minFrases} different customer phrases to recognize it: the skill's phrases already count and you can add your own.", { minFrases })}
      </p>
      <ErrorDeCampo id="superpoderes-error" mensaje={errores.procedures} />
      {erroresDeAcciones(errores).map((mensaje, i) => (
        <ErrorDeCampo key={mensaje} id={`acciones-error-${i}`} mensaje={mensaje} />
      ))}
      <AvisoDeRequisitos requisitos={requisitos} />
      {fuera.length > 0 && (
        <ul className="flex flex-col gap-3" aria-label={texto("Superpowers that don't apply to this agent")}>
          {fuera.map((id) => (
            <li key={id} className="flex flex-col gap-2 rounded-md border border-status-warning-border bg-status-warning-bg p-4">
              <p className="text-sm font-medium text-headline">{nombreDeSuperpoder(id)}</p>
              <p className="text-sm text-body">
                {texto("No longer available for this agent. Remove it to be able to publish.")}
              </p>
              <ErrorDeCampo id={`poder-${id}-error`} mensaje={erroresPorPoder[id]} />
              <div>
                <Button type="button" variant="outline" size="sm" disabled={soloLectura} onClick={() => poner(id, { activo: false })}>
                  {texto("Remove")}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {/* SPEC-48, HU-AOS-83: una tarjeta por dominio («Ventas», «Formas de pago»…), no poderes sueltos. */}
      <div className="flex flex-col gap-5">
        {agruparPorDominio(manuales).map((dominio) => (
          <section
            key={dominio.key}
            aria-labelledby={`dominio-${dominio.key}`}
            className="flex flex-col gap-3 rounded-md border border-border-soft p-4"
            data-dominio={dominio.key}
          >
            <h3 id={`dominio-${dominio.key}`} className="text-sh-block font-display text-headline">
              {dominio.label}
            </h3>
            <ul className="flex flex-col gap-3">
              {dominio.items.map((poder) => {
                const enEditor = estado.superpoderes[poder.id] ?? { activo: false, frases: [] };
                const error = erroresPorPoder[poder.id];
                const total = frasesDistintas(poder, enEditor.frases);
                const idError = `poder-${poder.id}-error`;
                return (
                  <li key={poder.id} className="rounded-md border border-border-soft p-4">
                    {interruptor ? (
                      <div className="flex items-start gap-3">
                        <Switch
                          id={`poder-${poder.id}`}
                          aria-label={poder.title}
                          checked={enEditor.activo}
                          disabled={soloLectura}
                          onCheckedChange={(activo) => poner(poder.id, { activo })}
                        />
                        <p className="text-sm font-medium text-headline">{poder.title}</p>
                      </div>
                    ) : (
                      <Checkbox
                        id={`poder-${poder.id}`}
                        label={poder.title}
                        checked={enEditor.activo}
                        disabled={soloLectura}
                        onCheckedChange={(activo) => poner(poder.id, { activo })}
                      />
                    )}
                    {poder.description && <p className={cn("mt-1 text-sm text-text-soft", interruptor ? "pl-12" : "pl-7")}>{poder.description}</p>}
                    <p className={cn("mt-1 text-xs text-text-soft", interruptor ? "pl-12" : "pl-7")}>
                      {texto("From the {nombreDeHabilidad} skill", { nombreDeHabilidad: nombreDeHabilidad(poder.skill) })}
                    </p>
                    {enEditor.activo && soloLectura && (
                      <ul className={cn("mt-3 flex flex-wrap gap-2", interruptor ? "pl-12" : "pl-7")} aria-label={texto("{title} phrases", { title: poder.title })}>
                        {[...new Set([...poder.phrases, ...enEditor.frases])].map((frase) => (
                          <li key={frase} className="rounded-sm border border-border-soft px-2 py-1 text-sm text-body">
                            {frase}
                          </li>
                        ))}
                      </ul>
                    )}
                    {enEditor.activo && !soloLectura && (
                      <div className={cn("mt-3 flex flex-col gap-3", interruptor ? "pl-12" : "pl-7")}>
                        <div className="flex flex-col gap-1.5">
                          <p className="text-sm font-medium text-headline">{texto("Phrases suggested by the skill")}</p>
                          <ul className="flex flex-wrap gap-2">
                            {poder.phrases.map((frase) => (
                              <li key={frase} className="rounded-sm border border-border-soft px-2 py-1 text-sm text-body">
                                {frase}
                              </li>
                            ))}
                          </ul>
                        </div>
                        <div className="flex flex-col gap-1.5">
                          <label htmlFor={`poder-${poder.id}-frase`} className="text-sm font-medium text-headline">
                            {texto("Your phrases")}
                          </label>
                          <ListaDeFrases
                            id={`poder-${poder.id}-frase`}
                            frases={enEditor.frases}
                            onChange={(frases) => poner(poder.id, { frases })}
                            placeholder={texto("How one of your customers asks for it")}
                            agregarLabel={texto("Add phrase")}
                            max={MAX_FRASES_PROPIAS}
                            onPendiente={registrarPendiente?.(`poder-${poder.id}-frase`)}
                            invalido={Boolean(error)}
                            describedBy={error ? idError : undefined}
                          />
                          <div className="flex items-center gap-2">
                            <Badge variant={total >= minFrases ? "success" : "warning"}>
                              {texto("{total} phrases (minimum {minFrases})", { total, minFrases })}
                            </Badge>
                          </div>
                          <ErrorDeCampo id={idError} mensaje={error} />
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
      {delServidor.length > 0 && (
        <Avanzado titulo={texto("What turns on by itself")}>
          <p className="text-sm text-body">
            {texto("The system turns these on based on how this agent charges. There's nothing to check.")}
          </p>
          <ul className="flex flex-col gap-3">
            {delServidor.map((poder) => (
              <li key={poder.id} className="rounded-md border border-border-soft p-4" data-automatico={poder.id}>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-medium text-headline">{poder.title}</p>
                  <Badge variant={automaticos[poder.id].activo ? "success" : "neutral"}>
                    {automaticos[poder.id].activo ? texto("Active||activo") : texto("Not activated")}
                  </Badge>
                </div>
                <p className="mt-1 text-sm text-text-soft">{automaticos[poder.id].linea}</p>
              </li>
            ))}
          </ul>
        </Avanzado>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ 4. memoria
export function PasoMemoria({
  estado,
  cambiar,
  errores,
  agenteId,
}: {
  estado: EstadoDelEditor;
  cambiar: Cambiar;
  errores: Errores;
  agenteId: string;
}) {
  function alternar(id: string, activo: boolean) {
    cambiar({ alcances: activo ? [...new Set([...estado.alcances, id])] : estado.alcances.filter((a) => a !== id) });
  }
  return (
    <div className="flex max-w-xl flex-col gap-4">
      <fieldset className="flex flex-col gap-2" aria-describedby={errores["memory.readScopes"] ? "memoria-error" : undefined}>
        <legend className="mb-1 text-sm font-medium text-headline">{texto("What it can remember")}</legend>
        {ALCANCES_DE_MEMORIA.map((alcance) => (
          <Checkbox
            key={alcance.id}
            id={`memoria-${alcance.id}`}
            label={alcance.label}
            checked={estado.alcances.includes(alcance.id)}
            onCheckedChange={(activo) => alternar(alcance.id, activo)}
          />
        ))}
        <ErrorDeCampo id="memoria-error" mensaje={errores["memory.readScopes"]} />
      </fieldset>
      <Avanzado>
        <Field
          label={texto("Recent messages it keeps in mind")}
          htmlFor="memoria-turnos"
          help={texto("Between 1 and 500. More messages = more context and more cost.")}
          error={errores["memory.shortTermTurns"]}
        >
          <InputNumero
            id="memoria-turnos"
            min={1}
            max={500}
            value={estado.turnosDeMemoria}
            onValueChange={(turnosDeMemoria) => cambiar({ turnosDeMemoria })}
            className="max-w-32"
          />
        </Field>
      </Avanzado>
      <SeccionConocimiento
        conocimiento={estado.conocimiento}
        cambiar={(cambio) => cambiar({ conocimiento: { ...estado.conocimiento, ...cambio } })}
        agenteId={agenteId}
        errores={errores}
      />
    </div>
  );
}

/** Documentos del negocio (HU-AOS-49): activar la búsqueda y ajustarla. */
function SeccionConocimiento({
  conocimiento,
  cambiar,
  agenteId,
  errores,
}: {
  conocimiento: ConocimientoEnEditor;
  cambiar: (cambio: Partial<ConocimientoEnEditor>) => void;
  agenteId: string;
  errores: Errores;
}) {
  const umbralPropio = conocimiento.umbral !== null;
  return (
    <section aria-labelledby="conocimiento-titulo" className="flex flex-col gap-4 border-t border-border-soft pt-4">
      <h3 id="conocimiento-titulo" className="text-sm font-medium text-headline">
        {texto("Business documents")}
      </h3>
      <div className="flex items-start gap-3">
        <Switch
          id="conocimiento-activo"
          checked={conocimiento.activo}
          onCheckedChange={(activo) => cambiar({ activo })}
          aria-describedby="conocimiento-ayuda"
        />
        <div>
          <label htmlFor="conocimiento-activo" className="text-sm font-medium text-headline">
            {texto("Reply using the documents you upload")}
          </label>
          <p id="conocimiento-ayuda" className="text-sm text-text-soft">
            {tr("It searches your FAQs, catalogs, and policies before replying, and cites where the information comes from. Documents are uploaded in <0>What it knows › Knowledge</0>.", {}, [(dentro) => <Link href={`/agents/${agenteId}?tab=sabe`} className="text-link underline underline-offset-2">{dentro}</Link>])}
          </p>
        </div>
      </div>
      {conocimiento.activo && (
        <>
          <div className="flex flex-col gap-2">
            {/* El grupo ya se llama así para el lector de pantalla. */}
            <p aria-hidden className="text-sm font-medium text-headline">
              {texto("How it searches")}
            </p>
            <RadioGroup
              label={texto("How it searches")}
              name="conocimiento-modo"
              options={MODOS}
              value={conocimiento.modo}
              onValueChange={(modo) => cambiar({ modo: modo as ModoDeBusqueda })}
            />
          </div>
          <Avanzado titulo={texto("Search settings")}>
            <Field
              label={texto("Fragments it uses per reply")}
              htmlFor="conocimiento-fragmentos"
              help={texto("Between 1 and {MAX_FRAGMENTOS}. More fragments = more context and more cost per reply.", { MAX_FRAGMENTOS })}
              error={errores["knowledge.topK"]}
            >
              <InputNumero
                id="conocimiento-fragmentos"
                min={1}
                max={MAX_FRAGMENTOS}
                value={conocimiento.fragmentos}
                onValueChange={(fragmentos) => cambiar({ fragmentos })}
                className="max-w-32"
              />
            </Field>
            <div className="flex items-start gap-3">
              <Switch
                id="conocimiento-umbral-propio"
                checked={umbralPropio}
                onCheckedChange={(propio) => cambiar({ umbral: propio ? 0.45 : null })}
                aria-describedby="conocimiento-umbral-ayuda"
              />
              <div>
                <label htmlFor="conocimiento-umbral-propio" className="text-sm font-medium text-headline">
                  {texto("Set the minimum similarity")}
                </label>
                <p id="conocimiento-umbral-ayuda" className="text-sm text-text-soft">
                  {texto("Off, it uses the value calibrated for each mode (recommended).")}
                </p>
              </div>
            </div>
            {umbralPropio && (
              <Field
                label={texto("Minimum similarity (0 to 1)")}
                htmlFor="conocimiento-umbral"
                help={texto("Higher = fewer fragments, and only those very similar to the question.")}
                error={errores["knowledge.minScore"]}
              >
                <InputNumero
                  id="conocimiento-umbral"
                  decimal
                  min={0}
                  max={1}
                  step={0.05}
                  value={conocimiento.umbral ?? 0}
                  onValueChange={(umbral) => cambiar({ umbral })}
                  className="max-w-32"
                />
              </Field>
            )}
          </Avanzado>
        </>
      )}
    </section>
  );
}

// ------------------------------------------------------------------ 5. publicar
export function PasoPublicar({
  destinos,
  destinosError,
  personal = false,
  elegidas,
  alternar,
  errores,
  notas,
  setNotas,
  requisitos = [],
  modelo = null,
}: {
  destinos: PublishTarget[];
  destinosError: string | null;
  /** HU-PERS-09: un asistente personal solo se publica en una conexión restringida. */
  personal?: boolean;
  elegidas: string[];
  alternar: (id: string, activo: boolean) => void;
  errores: Errores;
  notas: string;
  setNotas: (notas: string) => void;
  requisitos?: Requirement[];
  /** Modelo con el que atenderá y de dónde sale (HU-AOS-79). Solo se muestra: el dueño no lo elige aquí. */
  modelo?: { nombre: string; origen: "negocio" | "agente" } | null;
}) {
  return (
    <div className="flex max-w-xl flex-col gap-4">
      {modelo && (
        <p className="text-sm text-body">
          {modelo.origen === "negocio" ? tr("Uses your business's model: <0>{nombre}</0>. <1>Change in Settings</1>", { nombre: modelo.nombre }, [(dentro) => <span className="font-medium text-headline">{dentro}</span>, (dentro) => <Link href="/settings" className="text-link underline-offset-2 hover:underline">{dentro}</Link>]) : tr("Uses the model set for this agent: <0>{nombre}</0>. <1>Change in Settings</1>", { nombre: modelo.nombre }, [(dentro) => <span className="font-medium text-headline">{dentro}</span>, (dentro) => <Link href="/settings" className="text-link underline-offset-2 hover:underline">{dentro}</Link>])}
        </p>
      )}
      <AvisoDeRequisitos
        requisitos={requisitos}
        titulo={texto("You can publish, but your agent won't fully work until you set up:")}
      />
      <p className="text-sm text-body">
        {texto("An agent is always published on at least one connection. Publishing prepares a new version of each chosen connection; your customers don't see it until you activate it.")}
      </p>
      {destinosError ? (
        <FormFeedback error={<>{texto("Couldn't load the connections: {destinosError}", { destinosError })}</>} />
      ) : destinos.length === 0 ? (
        <p className="text-sm text-body">
          {texto("You don't have any connections ready for agents. Connect a channel in Connections and come back here to publish.")}
        </p>
      ) : (
        <>
        {sinConexionRestringida(destinos, personal) && (
          <p role="status" className="rounded-md bg-status-warning-bg px-3 py-2 text-sm text-status-warning-fg">
            {TEXTO_SIN_CONEXION_RESTRINGIDA()}
          </p>
        )}
        <fieldset className="flex flex-col gap-2" aria-describedby={errores.connection_ids ? "conexiones-error" : undefined}>
          <legend className="mb-1 text-sm font-medium text-headline">{texto("Connections where it serves")}</legend>
          {destinos.map((d, i) => {
            const error = errores[`connection_ids[${elegidas.indexOf(d.connection_id)}]`];
            const motivo = motivoNoElegible(d, personal);
            return (
              <div key={d.connection_id} className="flex flex-col gap-1">
                <div className="flex items-center gap-2">
                  <Checkbox
                    id={`conexion-${i}`}
                    label={`${d.label || canalLabel(d.channel)}${d.label ? ` · ${canalLabel(d.channel)}` : ""}`}
                    checked={elegidas.includes(d.connection_id)}
                    disabled={!destinoElegible(d, personal)}
                    onCheckedChange={(activo) => alternar(d.connection_id, activo)}
                  />
                  {d.installed && <Badge variant="info">{texto("Already installed")}</Badge>}
                </div>
                {motivo && (
                  <p className="pl-7 text-sm text-text-soft">
                    {motivo.texto}
                    {motivo.href && motivo.enlace && (
                      <>
                        {" "}
                        <Link href={motivo.href} className="font-medium text-link underline-offset-2 hover:underline">
                          {motivo.enlace}
                        </Link>
                      </>
                    )}
                  </p>
                )}
                {!d.covers_skills && (
                  <p className="pl-7 text-sm text-text-soft">
                    {texto("Missing skills: {missing_skills}.", { missing_skills: d.missing_skills.map(habilidadLabel).join(", ") })}
                  </p>
                )}
                {elegidas.includes(d.connection_id) && <ErrorDeCampo id={`conexion-${i}-error`} mensaje={error} />}
              </div>
            );
          })}
          <ErrorDeCampo id="conexiones-error" mensaje={errores.connection_ids} />
        </fieldset>
        </>
      )}
      <Field
        label={texto("What changed (optional)")}
        htmlFor="publicar-notas"
        help={texto("It's kept in the version history.")}
      >
        <Textarea id="publicar-notas" value={notas} maxLength={2000} rows={2} onChange={(e) => setNotas(e.target.value)} />
      </Field>
    </div>
  );
}


// ------------------------------------------------------------------ flujo de atención
/** Editor del flujo del agente (ADR-0195, HU-AOS-76): secciones y acciones, sin tocar el AgentSpec. */
export function PasoFlujo({
  flujo,
  acciones,
  cambiar,
  errores,
  semilla,
  guion,
}: {
  flujo: FlujoDelAgente;
  acciones: AccionDelFlujo[];
  cambiar: (flujo: FlujoDelAgente) => void;
  errores: Errores;
  /** true cuando el flujo que se muestra es la semilla del pack y aún no se guardó. */
  semilla: boolean;
  /** Guion por formas de pago (SPEC-48, HU-COM-25): los bloques de pago y cómo restaurar lo sugerido. */
  guion?: { bloques: BloqueConEstado[]; onRestaurar: () => void; restaurado: boolean };
}) {
  const disponibles = acciones.filter((a) => a.enabled || a.by_superpower);

  function conSeccion(i: number, cambio: Partial<FlujoDelAgente["sections"][number]>) {
    cambiar({ sections: flujo.sections.map((s, j) => (j === i ? { ...s, ...cambio } : s)) });
  }

  function mover(i: number, delta: number) {
    const destino = i + delta;
    if (destino < 0 || destino >= flujo.sections.length) return;
    const copia = [...flujo.sections];
    [copia[i], copia[destino]] = [copia[destino], copia[i]];
    cambiar({ sections: copia });
  }

  function quitar(i: number) {
    cambiar({ sections: flujo.sections.filter((_, j) => j !== i) });
  }

  function agregarSeccion() {
    const id = idDeSeccion(texto("New section"), flujo.sections.map((s) => s.id));
    cambiar({ sections: [...flujo.sections, { id, label: texto("New section"), purpose: "", tools: [] }] });
  }

  function agregarAccion(i: number, tool: string) {
    if (!tool || flujo.sections[i]?.tools.includes(tool)) return;
    conSeccion(i, { tools: [...flujo.sections[i].tools, tool] });
  }

  function quitarAccion(i: number, tool: string) {
    conSeccion(i, { tools: flujo.sections[i].tools.filter((t) => t !== tool) });
  }

  return (
    <div className="flex max-w-2xl flex-col gap-4">
      <p className="text-sm text-body">
        {texto("These are the steps this agent follows when serving customers. Each section groups the actions for that moment; you can only choose actions the agent has turned on or that a superpower grants it.")}
      </p>
      {semilla && (
        <p className="rounded-md bg-status-info-bg px-3 py-2 text-sm text-status-info-fg">
          {texto("We started from its skill's suggested flow. You can change it: this agent is independent of the others.")}
        </p>
      )}
      {guion && (
        <section aria-labelledby="guion-formas" className="flex flex-col gap-3 rounded-md border border-border-soft p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 id="guion-formas" className="text-sm font-medium text-headline">
              {texto("Blocks by payment method")}
            </h3>
            <Button type="button" variant="outline" size="sm" className="min-h-11" disabled={guion.restaurado} onClick={guion.onRestaurar}>
              {texto("Restore suggested script")}
            </Button>
          </div>
          <ol className="flex flex-col gap-2">
            {guion.bloques.map((b) => (
              <li key={b.id} className="flex flex-wrap items-start gap-2 text-sm" data-bloque={b.id}>
                {b.estado === "activo" ? (
                  <Badge variant="success">{ETIQUETA_DE_BLOQUE.activo}</Badge>
                ) : b.estado === "opcional" ? (
                  <Badge variant="warning">{ETIQUETA_DE_BLOQUE.opcional}</Badge>
                ) : (
                  <Badge variant="neutral">{ETIQUETA_DE_BLOQUE.oculto}</Badge>
                )}
                <span className="min-w-0 flex-1">
                  <span className="font-medium text-headline">{b.label}</span>
                  <span className="text-text-soft">
                    {" "}{b.estado === "activo" ? b.enElGuion ? `· ${texto("is in the script.")}` : `· ${texto("is missing from the script: click “Restore suggested script”.")}` : b.estado === "opcional" ? b.metodo === "transferencia" ? `· ${texto("finish setting up bank transfer (account and asking for a receipt) to use it.")}` : `· ${texto("connect online payments to use it.")}` : b.metodo === "transferencia" ? `· ${texto("shows up if you turn on bank transfer.")}` : `· ${texto("shows up if you turn on online payment.")}`}
                  </span>
                </span>
              </li>
            ))}
          </ol>
        </section>
      )}
      {flujo.sections.length === 0 && <p className="text-sm text-text-soft">{texto("No sections yet. Add the first one.")}</p>}
      {flujo.sections.map((seccion, i) => {
        const libres = disponibles.filter((a) => !seccion.tools.includes(a.tool));
        return (
          <section key={seccion.id} className="flex flex-col gap-3 rounded-md border border-border-soft p-4">
            <div className="flex items-start gap-2">
              <span className="mt-2 w-6 shrink-0 text-xs text-text-soft tabular-nums">{i + 1}.</span>
              <Field label={texto("Section name")} htmlFor={`flujo-label-${i}`} error={errores[`flow.sections[${i}].label`]} className="flex-1">
                <Input
                  id={`flujo-label-${i}`}
                  value={seccion.label}
                  maxLength={80}
                  onChange={(e) => conSeccion(i, { label: e.target.value })}
                />
              </Field>
              <div className="mt-7 flex items-center gap-1">
                <Button type="button" variant="ghost" size="icon" aria-label={texto("Move section up")} disabled={i === 0} onClick={() => mover(i, -1)}>
                  <ArrowUp className="h-4 w-4" aria-hidden />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={texto("Move section down")}
                  disabled={i === flujo.sections.length - 1}
                  onClick={() => mover(i, 1)}
                >
                  <ArrowDown className="h-4 w-4" aria-hidden />
                </Button>
                <Button type="button" variant="ghost" size="icon" aria-label={texto("Remove section")} onClick={() => quitar(i)}>
                  <X className="h-4 w-4" aria-hidden />
                </Button>
              </div>
            </div>
            <Field label={texto("What it's for||es")} htmlFor={`flujo-purpose-${i}`} help={texto("A phrase the agent uses to know what to do at this stage.")}>
              <Textarea
                id={`flujo-purpose-${i}`}
                rows={2}
                maxLength={500}
                value={seccion.purpose}
                onChange={(e) => conSeccion(i, { purpose: e.target.value })}
              />
            </Field>
            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium text-headline">{texto("Actions in this section")}</span>
              {seccion.tools.length === 0 ? (
                <p className="text-xs text-text-soft">{texto("No actions: the section only guides the conversation.")}</p>
              ) : (
                <ul className="flex flex-wrap gap-2">
                  {seccion.tools.map((tool) => (
                    <li key={tool} className="flex items-center gap-1 rounded-full border border-border-soft bg-surface px-3 py-1 text-xs">
                      <span>{nombreDeAccion(tool)}</span>
                      <button
                        type="button"
                        className="rounded-full p-0.5 hover:bg-hover focus-visible:outline-2 focus-visible:outline-focus"
                        aria-label={texto("Remove {nombreDeAccion}", { nombreDeAccion: nombreDeAccion(tool) })}
                        onClick={() => quitarAccion(i, tool)}
                      >
                        <X className="h-3 w-3" aria-hidden />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <div className="flex flex-wrap items-end gap-2">
                <Field label={texto("Add action")} htmlFor={`flujo-add-${i}`} className="min-w-56 flex-1">
                  <Select
                    id={`flujo-add-${i}`}
                    value=""
                    onChange={(e) => {
                      agregarAccion(i, e.target.value);
                      e.target.value = "";
                    }}
                  >
                    <option value="">{texto("Choose an action…")}</option>
                    {libres.map((a) => (
                      <option key={a.tool} value={a.tool}>
                        {a.by_superpower && !a.enabled ? texto("{nombreDeAccion} (granted by a superpower)", { nombreDeAccion: nombreDeAccion(a.tool) }) : nombreDeAccion(a.tool)}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>
            </div>
          </section>
        );
      })}
      <div>
        <Button type="button" variant="outline" onClick={agregarSeccion}>
          <Plus className="mr-1 h-4 w-4" aria-hidden />
          {texto("Add section")}
        </Button>
      </div>
    </div>
  );
}
