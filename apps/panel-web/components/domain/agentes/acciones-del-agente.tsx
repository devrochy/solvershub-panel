"use client";

import { AlertCircle } from "lucide-react";

import { ListaDeAcciones } from "@/components/domain/agentes/lista-de-acciones";
import { TarjetaDesplegable } from "@/components/domain/agentes/tarjeta-desplegable";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { InputNumero } from "@/components/ui/input-numero";
import { Switch } from "@/components/ui/switch";
import { MAX_TOPE, TOPE_SUGERIDO, resumenDeAccion, type AccionEnEditor } from "@/lib/acciones-del-agente";
import type { AgentPosibles } from "@/lib/api/types";
import { TOOL as TOOL_CONOCIMIENTO } from "@/lib/conocimiento";
import { agruparAcciones, nombreDeAccion } from "@/lib/grupos-de-acciones";
import { t, tr } from "@/lib/i18n";
import { estadoDeAccion, resumenDeEncendidas, seccionesPorHabilidad } from "@/lib/habilidades-con-acciones";
import { CONOCIMIENTO } from "@/lib/habilidades-del-agente";

function ErrorDeAccion({ id, mensaje }: { id: string; mensaje?: string }) {
  if (!mensaje) return null;
  return (
    <p id={id} role="alert" className="flex items-start gap-1.5 text-sm text-status-danger-fg">
      <AlertCircle aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
      {mensaje}
    </p>
  );
}

const NotaDeConocimiento = () => (
  <p className="text-sm text-text-soft">
    {t("Document search is turned on and adjusted in the “Memory and knowledge” step.")}
  </p>
);

/** Id seguro para el DOM a partir del nombre de la acción (solo letras, números y `_`, ACTION_PATTERN). */
const idDe = (tool: string) => `accion-${tool}`;
/** El id del grupo viene de la API: se limpia para que sirva de id del DOM y de `aria-labelledby`. */
const idDeGrupo = (grupo: string) => `grupo-${grupo.replace(/[^A-Za-z0-9_-]/g, "_")}`;

/**
 * Pestaña «Acciones» del editor (fase 5a de la SPEC «habilidades por agente», ADR-0190 en preparación):
 * las acciones del agente agrupadas por lo que hacen, y por cada una encendido, tope por conversación y
 * si pide confirmación. Los cambios van al borrador; se publican como el resto del agente.
 */
export function AccionesDelAgente({
  acciones,
  cambiar,
  erroresPorAccion = {},
  errores = [],
  conConocimiento = false,
  soloLectura = false,
  gruposDeLaApi = {},
  posibles = null,
  porSuperpoder = [],
}: {
  acciones: Record<string, AccionEnEditor>;
  cambiar: (acciones: Record<string, AccionEnEditor>) => void;
  /** Errores de la API junto a cada acción (p. ej. una acción que ya no existe). */
  erroresPorAccion?: Record<string, string>;
  /** Errores de las acciones que no son de una sola (p. ej. una acción repetida). */
  errores?: string[];
  /** El agente busca en los documentos del negocio: se explica dónde se controla. */
  conConocimiento?: boolean;
  soloLectura?: boolean;
  /** Grupo de cada acción según la API (`group` de `GET /admin/agents/{id}/actions`); la que no esté se agrupa por su nombre. */
  gruposDeLaApi?: Record<string, string>;
  /** Las habilidades de su tipo con sus acciones (HU-AOS-95); sin ellas, las acciones se agrupan por lo que hacen. */
  posibles?: AgentPosibles | null;
  /** Acciones que concede un superpoder aunque no estén en el borrador. */
  porSuperpoder?: string[];
}) {
  function poner(tool: string, cambio: Partial<AccionEnEditor>) {
    cambiar({ ...acciones, [tool]: { ...acciones[tool], ...cambio } });
  }

  const grupos = agruparAcciones(Object.keys(acciones).map((tool) => ({ tool, grupo: gruposDeLaApi[tool] })));
  const nota = conConocimiento && <NotaDeConocimiento />;
  const porHabilidad = posibles?.type_key ? seccionesPorHabilidad(Object.keys(acciones), posibles, gruposDeLaApi) : null;

  if (grupos.length === 0 && !porHabilidad?.length) {
    return (
      <div className="flex flex-col gap-3">
        <p className="text-sm text-body">{t("This agent has no actions yet. They come with the template you used to create it.")}</p>
        {nota}
      </div>
    );
  }

  function fila(tool: string) {
    const accion = acciones[tool];
    const id = idDe(tool);
    const nombre = nombreDeAccion(tool);
    const error = erroresPorAccion[tool];
    if (accion.quitada) {
      return (
        <li key={tool} className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-dashed border-border-soft p-4">
          <p className="text-sm text-text-soft">
            {tr("<0>{nombre}</0>: removed on save.", { nombre }, [(dentro) => <span className="text-headline line-through">{dentro}</span>])}
          </p>
          <Button type="button" variant="outline" size="sm" disabled={soloLectura} onClick={() => poner(tool, { quitada: false })}>{t("Undo")}</Button>
        </li>
      );
    }
    return (
      <li key={tool} className="rounded-md border border-border-soft p-4">
        <div className="flex items-start gap-3">
          <Switch
            id={id}
            aria-label={nombre}
            checked={accion.activo}
            disabled={soloLectura}
            onCheckedChange={(activo) => poner(tool, { activo })}
          />
          <div className="flex min-w-0 flex-col gap-0.5">
            <label htmlFor={id} className="text-sm font-medium text-headline">
              {nombre}
            </label>
            <p className="text-sm text-text-soft">{resumenDeAccion(accion)}</p>
          </div>
        </div>
        {error && (
          <div className="mt-3 flex flex-col gap-2 pl-12">
            <ErrorDeAccion id={`${id}-error`} mensaje={error} />
            <div>
              <Button type="button" variant="outline" size="sm" disabled={soloLectura} onClick={() => poner(tool, { quitada: true })}>{t("Remove from agent")}</Button>
            </div>
          </div>
        )}
        {accion.activo && !soloLectura && (
          <div className="mt-3 flex flex-col gap-3 pl-12">
            <div className="flex flex-wrap items-center gap-3">
              <Checkbox
                id={`${id}-con-tope`}
                label={t("Set a limit per conversation")}
                checked={accion.tope !== null}
                onCheckedChange={(conTope) => poner(tool, { tope: conTope ? TOPE_SUGERIDO : null })}
              />
              {accion.tope !== null && (
                <span className="flex items-center gap-2 text-sm text-body">
                  <InputNumero
                    id={`${id}-tope`}
                    aria-label={t("Times per conversation for {nombre}", { nombre })}
                    min={1}
                    max={MAX_TOPE}
                    value={accion.tope}
                    onValueChange={(tope) => poner(tool, { tope })}
                    className="w-24"
                  />
                  {t("times at most")}
                </span>
              )}
            </div>
            <Checkbox
              id={`${id}-confirmar`}
              label={t("Ask for confirmation before doing it")}
              checked={accion.confirmar}
              onCheckedChange={(confirmar) => poner(tool, { confirmar })}
            />
          </div>
        )}
      </li>
    );
  }

  const intro = (
    <p className="text-sm text-body">
      {t("This is what the agent can do for your customers. Turn off what you don't want it to do, cap how many times per conversation or require the customer to confirm first: when it uses it outside a superpower, it asks first.")}
    </p>
  );
  const sueltos = errores.map((mensaje, i) => <ErrorDeAccion key={mensaje} id={`acciones-error-${i}`} mensaje={mensaje} />);

  // HU-AOS-95: con el tipo del agente, las acciones van dentro de la habilidad que las trae.
  if (porHabilidad) {
    return (
      <div className="flex flex-col gap-6">
        {intro}
        {sueltos}
        <ul aria-label={t("Actions by skill")} className="flex flex-col gap-3">
          {porHabilidad.map((s) => {
            const encendidas = s.acciones.filter((a) => acciones[a].activo && !acciones[a].quitada).length;
            const resumen = resumenDeEncendidas(encendidas, s.acciones.length);
            return (
              <TarjetaDesplegable
                key={s.id}
                titulo={s.titulo}
                descripcion={[s.descripcion, resumen && `${resumen}.`].filter(Boolean).join(" ")}
                etiqueta={s.sinAgregar ? t("Not added") : undefined}
                // Un error o algo por quitar no puede quedar escondido.
                forzarAbierta={s.acciones.some((a) => Boolean(erroresPorAccion[a]) || Boolean(acciones[a].quitada))}
              >
                {s.acciones.length > 0 && <ul className="flex flex-col gap-3">{s.acciones.map(fila)}</ul>}
                <ListaDeAcciones
                  titulo={t("Other actions: {habilidad}", { habilidad: s.titulo })}
                  acciones={s.disponibles.map((tool) => ({
                    tool,
                    estado: tool === TOOL_CONOCIMIENTO && conConocimiento ? "encendida" : estadoDeAccion(tool, {}, porSuperpoder),
                  }))}
                />
                {s.acciones.length + s.disponibles.length === 0 && s.tipo !== "datos" && (
                  <p className="text-sm text-text-soft">{t("This skill has no actions to adjust here.")}</p>
                )}
                {s.id === CONOCIMIENTO && !s.sinAgregar && <NotaDeConocimiento />}
                {s.sinAgregar && (
                  <p className="text-sm text-text-soft">{t("To use it, add it under “What it knows” on the agent's page.")}</p>
                )}
                {s.tipo === "datos" && (
                  <p className="text-sm text-text-soft">{t("Choose which details it asks for in the “Customer details” step.")}</p>
                )}
              </TarjetaDesplegable>
            );
          })}
        </ul>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {intro}
      {sueltos}
      {nota}
      {grupos.map(({ grupo, acciones: delGrupo }) => (
        <section key={grupo.id} aria-labelledby={idDeGrupo(grupo.id)} className="flex flex-col gap-3">
          <div>
            <h3 id={idDeGrupo(grupo.id)} className="font-display text-base font-semibold text-headline">
              {grupo.titulo}
            </h3>
            {grupo.descripcion && <p className="text-sm text-text-soft">{grupo.descripcion}</p>}
          </div>
          <ul className="flex flex-col gap-3">
            {delGrupo.map(({ tool }) => fila(tool))}
          </ul>
        </section>
      ))}
    </div>
  );
}
