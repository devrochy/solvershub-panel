"use client";

import type { ReactNode } from "react";
import { Ban, Check, CircleAlert, ClipboardList, Hand, Lock, MessageSquareText, UserRound } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { GrupoDeOpciones, TarjetaElegible } from "@/components/ui/elegibles";
import { EmptyState } from "@/components/ui/empty-state";
import { Switch } from "@/components/ui/switch";
import {
  agruparPorModulo,
  cambiosDeAccion,
  CUANTO_PREGUNTA,
  cuantoPreguntaActual,
  estaAjustada,
  METODOS_ENTREGA,
  NIVELES,
  opcionesDeCuantoPregunta,
  pistaDePiso,
  pistaDePorDefecto,
  resumenDeCuantoPregunta,
  type CuantoPregunta,
  type MetodoEntrega,
  type AgenteDatos,
  type AccionPolitica,
  type CampoPolitica,
  type EstadoDatos,
  type NivelDato,
} from "@/lib/datos-cliente";
import { cn } from "@/lib/utils";
import { t } from "@/lib/i18n";

const ICONO_DE_CUANTO: Record<CuantoPregunta, ReactNode> = {
  minimo: <UserRound className="h-5 w-5" />,
  justo: <ClipboardList className="h-5 w-5" />,
  completo: <MessageSquareText className="h-5 w-5" />,
};

/**
 * Ícono de cada nivel de un dato (HU-AOS-85). El nivel «Recomendado» lleva su ícono; la etiqueta
 *
 */
const ICONO_DE_NIVEL: Record<NivelDato, ReactNode> = {
  requerido: <CircleAlert aria-hidden className="h-3.5 w-3.5" />,
  recomendado: <Hand aria-hidden className="h-3.5 w-3.5" />,
  no_pedir: <Ban aria-hidden className="h-3.5 w-3.5" />,
};

/**
 * «Datos del cliente» de un agente especialista (HU-CRM-28): qué datos pide ESE agente en cada
 * operación que puede ejecutar. El estado y el guardado viven en el editor; este componente solo lo
 * presenta.
 *
 * Con `comoPaso` (HU-AOS-85) es el paso propio de Personalizar: la pregunta del paso es el título,
 * no hay botón propio (guarda «Guardar cambios» del editor) y los títulos empiezan en `h3`. Sin
 * `comoPaso` es una sección dentro de otro paso (la creación rápida y la bienvenida, hasta HU-AOS-86 y
 * HU-UX-25): conserva su botón y sus títulos empiezan en `h4`, bajo el `h3` de la sección.
 */
export function DatosDelAgente({
  politica,
  estado,
  guardado,
  herramientas,
  metodos,
  puedeEditar,
  guardando,
  sinGuardar,
  onNivel,
  onRestablecer,
  onHerramientas,
  onMetodo,
  onGuardar,
  onCuantoPregunta,
  comoPaso = false,
  errorDeMetodos,
}: {
  politica: AgenteDatos;
  estado: EstadoDatos;
  guardado: EstadoDatos;
  herramientas: boolean;
  metodos: MetodoEntrega[];
  puedeEditar: boolean;
  guardando: boolean;
  sinGuardar: boolean;
  onNivel: (accionId: string, clave: string, nivel: NivelDato) => void;
  onRestablecer: (accionId: string) => void;
  onHerramientas: (activo: boolean) => void;
  onMetodo: (metodo: MetodoEntrega, activo: boolean) => void;
  onGuardar?: () => void;
  /** Elige «Lo mínimo», «Lo justo» o «Completo» para todas las operaciones. */
  onCuantoPregunta?: (nivel: CuantoPregunta) => void;
  comoPaso?: boolean;
  /** Error de «Tipos de pedido» (por ejemplo, ninguno encendido). */
  errorDeMetodos?: string;
}) {
  const grupos = agruparPorModulo(politica.acciones);
  const procedimientos = politica.procedimientos ?? [];
  const conVentas = grupos.some((grupo) => grupo.modulo === "ventas");
  const bloqueado = !puedeEditar || guardando;
  const opciones = opcionesDeCuantoPregunta(politica);
  const cuanto = cuantoPreguntaActual(politica, estado);
  // Títulos: el paso trae su pregunta (h2); como sección, la sección ya tiene su h3.
  const Modulo = comoPaso ? "h3" : "h4";
  const Bloque = comoPaso ? "h3" : "h4";
  return (
    <div className="flex flex-col gap-6">
      <p className="max-w-2xl text-sm text-text-soft">
        {t("Choose, for each of this agent's operations, which data is essential, which is good to ask for and which doesn't need to be asked. It applies to this agent's next conversations, without publishing a new version.")}
      </p>

      {opciones.length > 1 && onCuantoPregunta && (
        <GrupoDeOpciones
          unica
          titulo={t("How much it asks")}
          ayuda={t("“Just enough” is what each operation includes by default. You can adjust field by field below.")}
          className="grid grid-cols-1 gap-3 sm:grid-cols-3"
        >
          {CUANTO_PREGUNTA.filter((n) => opciones.includes(n.id)).map((nivel) => (
            <TarjetaElegible
              key={nivel.id}
              nombre="cuanto-pregunta"
              valor={nivel.id}
              elegida={cuanto === nivel.id}
              onElegir={(valor) => onCuantoPregunta(valor as CuantoPregunta)}
              titulo={nivel.titulo}
              ayuda={resumenDeCuantoPregunta(politica, nivel.id)}
              icono={ICONO_DE_CUANTO[nivel.id]}
              baldosa
              deshabilitada={bloqueado}
            />
          ))}
        </GrupoDeOpciones>
      )}

      <Card>
        <CardContent className="flex items-start justify-between gap-4 pt-5">
          <div className="min-w-0">
            <p id="herramientas-titulo" className="text-sm font-medium text-headline">
              {t("Let this agent look up the customer's data and history")}
            </p>
            <p className="mt-1 max-w-xl text-sm text-text-soft">
              {t("The agent will see which data is missing before asking for it and a summary of what the customer has in your modules. It's off until you turn it on.")}
            </p>
          </div>
          <Switch
            checked={herramientas}
            onCheckedChange={onHerramientas}
            disabled={bloqueado}
            aria-label={t("Let this agent look up the customer's data and history")}
          />
        </CardContent>
      </Card>

      {conVentas && (
      <Card>
        <CardContent className="pt-5">
          <Bloque className="text-sm font-semibold text-headline">
            {comoPaso ? t("Order types") : t("Delivery methods it can offer")}
          </Bloque>
          <p className="mt-1 max-w-xl text-sm text-text-soft">
            {t("The agent will only offer the methods turned on. Leave at least one so it can close orders.")}
          </p>
          <ul className="mt-3 flex flex-col gap-3">
            {METODOS_ENTREGA.map((metodo) => {
              const activo = metodos.includes(metodo.id);
              const ultimo = activo && metodos.length === 1;
              return (
                <li key={metodo.id} className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-sm text-headline">{metodo.etiqueta}</p>
                    <p className="text-xs text-text-soft">
                      {ultimo ? t("{ayuda} At least one must remain.", { ayuda: metodo.ayuda }) : metodo.ayuda}
                    </p>
                  </div>
                  <Switch
                    checked={activo}
                    onCheckedChange={(valor) => onMetodo(metodo.id, valor)}
                    disabled={bloqueado || ultimo}
                    aria-label={t("Offer {etiqueta}", { etiqueta: metodo.etiqueta.toLowerCase() })}
                  />
                </li>
              );
            })}
          </ul>
          {errorDeMetodos && (
            <p role="alert" className="mt-3 text-sm text-status-danger-fg">
              {errorDeMetodos}
            </p>
          )}
        </CardContent>
      </Card>
      )}

      {grupos.length === 0 ? (
        <Card>
          <CardContent className="pt-5">
            <EmptyState
              title={t("This agent doesn't ask for data in its operations")}
              description={t("When you turn on an action that needs customer data (an order, an appointment or a sign-up), you'll be able to choose here what it asks for.")}
            />
          </CardContent>
        </Card>
      ) : (
        <>
          {!puedeEditar && (
            <p role="note" className="text-sm text-text-soft">
              {t("You can only view these settings. To change them, ask whoever manages the business for access.")}
            </p>
          )}
          {grupos.map((grupo) => (
            <section key={grupo.modulo} aria-labelledby={`modulo-${grupo.modulo}`} className="flex flex-col gap-3">
              <Modulo id={`modulo-${grupo.modulo}`} className="text-sm font-semibold text-headline">
                {grupo.nombre}
              </Modulo>
              {grupo.acciones.map((accion) => (
                <TarjetaDeAccion
                  key={accion.id}
                  accion={accion}
                  estado={estado[accion.id] ?? {}}
                  puedeEditar={puedeEditar}
                  deshabilitado={guardando}
                  ajustada={estaAjustada(politica, estado, accion.id)}
                  nivelDeTitulo={comoPaso ? "h4" : "h5"}
                  cambios={cambiosDeAccion(politica, estado, accion.id, guardado)}
                  onNivel={(clave, nivel) => onNivel(accion.id, clave, nivel)}
                  onRestablecer={() => onRestablecer(accion.id)}
                />
              ))}
            </section>
          ))}
          {puedeEditar && !comoPaso && onGuardar && (
            <div className="flex flex-wrap items-center gap-3">
              <Button type="button" variant="accent" disabled={guardando || !sinGuardar} onClick={onGuardar}>
                {guardando ? t("Saving…") : t("Save customer data")}
              </Button>
              {sinGuardar && !guardando && <span className="text-sm text-text-soft">{t("You have unsaved changes.")}</span>}
            </div>
          )}
        </>
      )}

      {procedimientos.length > 0 && (
        <Card>
          <CardContent className="pt-5">
            <Bloque className="text-sm font-semibold text-headline">{t("Data each superpower requires")}</Bloque>
            <p className="mt-1 max-w-2xl text-sm text-text-soft">
              {t("This data is defined by the superpower's path. It isn't changed from this screen: if a superpower needs it, the agent asks for it even if it doesn't appear here.")}
            </p>
            <ul className="mt-3 flex flex-col gap-3">
              {procedimientos.map((procedimiento) => (
                <li key={procedimiento.id} className="rounded-md border border-border-soft p-3">
                  <p className="text-sm font-medium text-headline">{procedimiento.titulo}</p>
                  <ul className="mt-1 flex flex-wrap gap-1.5">
                    {procedimiento.datos.map((dato) => (
                      <li
                        key={dato.clave}
                        className="rounded-full border border-border-soft px-2 py-0.5 text-xs text-text-soft"
                      >
                        {dato.obligatorio ? `${dato.etiqueta}${dato.condicion ? ` · ${dato.condicion}` : ""}` : t("{etiqueta}{value} · conditional", { etiqueta: dato.etiqueta, value: dato.condicion ? ` · ${dato.condicion}` : "" })}
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function TarjetaDeAccion({
  accion,
  estado,
  puedeEditar,
  deshabilitado,
  ajustada,
  cambios,
  nivelDeTitulo,
  onNivel,
  onRestablecer,
}: {
  nivelDeTitulo: "h4" | "h5";
  accion: AccionPolitica;
  estado: Record<string, NivelDato>;
  puedeEditar: boolean;
  deshabilitado: boolean;
  ajustada: boolean;
  cambios: number;
  onNivel: (clave: string, nivel: NivelDato) => void;
  onRestablecer: () => void;
}) {
  const titulo = `accion-${accion.id}`;
  const Titulo = nivelDeTitulo;
  return (
    <Card>
      <CardContent className="pt-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <Titulo id={titulo} className="text-sm font-medium text-headline">
            {accion.etiqueta}
            {cambios > 0 && <span className="ml-2 text-xs font-normal text-text-soft">{`· ${t("unsaved changes")}`}</span>}
          </Titulo>
          {puedeEditar && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={deshabilitado || !ajustada}
              onClick={onRestablecer}
              aria-label={t("Reset {etiqueta}", { etiqueta: accion.etiqueta })}
            >
              {t("Reset")}
            </Button>
          )}
        </div>
        <ul aria-labelledby={titulo} className="mt-3 flex flex-col divide-y divide-border-soft">
          {accion.campos.map((campo) => (
            <FilaDeDato
              key={campo.clave}
              accion={accion}
              campo={campo}
              nivel={estado[campo.clave] ?? campo.nivel}
              bloqueado={!puedeEditar || deshabilitado || !campo.ajustable}
              onNivel={(nivel) => onNivel(campo.clave, nivel)}
            />
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

function FilaDeDato({
  accion,
  campo,
  nivel,
  bloqueado,
  onNivel,
}: {
  accion: AccionPolitica;
  campo: CampoPolitica;
  nivel: NivelDato;
  bloqueado: boolean;
  onNivel: (nivel: NivelDato) => void;
}) {
  const nombre = `${accion.id}__${campo.clave}`;
  const pista = campo.ajustable ? pistaDePorDefecto(campo, nivel) : null;
  const idNota = `${nombre}-nota`;
  return (
    <li className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <div className="min-w-0">
        <p className="text-sm text-headline">{campo.etiqueta}</p>
        {!campo.ajustable && (
          <p id={idNota} className="flex items-center gap-1 text-xs text-text-soft">
            <Lock aria-hidden className="h-3 w-3" />
            {pistaDePiso(accion)}
          </p>
        )}
        {pista && (
          <p id={idNota} className="text-xs text-text-soft">
            {pista}
          </p>
        )}
      </div>
      <div
        role="radiogroup"
        aria-label={`${campo.etiqueta} (${accion.etiqueta})`}
        aria-describedby={!campo.ajustable || pista ? idNota : undefined}
        className="inline-flex shrink-0 overflow-hidden rounded-md border border-control-border"
      >
        {NIVELES.map((opcion) => {
          const marcado = nivel === opcion.id;
          return (
            <label
              key={opcion.id}
              title={opcion.ayuda}
              className={cn(
                // `relative` ancla el radio oculto: sin él, al enfocarlo la página saltaba a una zona en blanco (A-63).
                "relative flex cursor-pointer items-center gap-1 border-l border-control-border px-3 py-2 text-sm first:border-l-0",
                "transition-colors duration-150 has-[:focus-visible]:outline-2 has-[:focus-visible]:-outline-offset-2 has-[:focus-visible]:outline-focus",
                marcado ? "bg-hover font-medium text-headline" : "text-body hover:text-headline",
                bloqueado && "cursor-not-allowed opacity-60",
              )}
            >
              <input
                type="radio"
                name={nombre}
                value={opcion.id}
                checked={marcado}
                disabled={bloqueado}
                onChange={() => onNivel(opcion.id)}
                className="sr-only"
              />
              {marcado ? <Check aria-hidden className="h-3.5 w-3.5" /> : ICONO_DE_NIVEL[opcion.id]}
              {opcion.etiqueta}
            </label>
          );
        })}
      </div>
    </li>
  );
}
