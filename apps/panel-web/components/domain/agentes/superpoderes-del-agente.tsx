"use client";

import { useMemo, useState } from "react";
import Link from "next/link";

import { PasoSuperpoderes } from "@/components/domain/agentes/recorrido/pasos";
import { Button } from "@/components/ui/button";
import {
  contenidoDesdeEstado,
  erroresDelPaso,
  erroresPorSuperpoder,
  estadoDesdeBorrador,
  type Contenido,
  type Errores,
  type EstadoDelEditor,
} from "@/lib/agentes-editor";
import type { AgentDetail, Requirement, Superpower } from "@/lib/api/types";
import type { FormasDePago } from "@/lib/formas-de-pago";
import { habilidadLabel } from "@/lib/labels";
import { automaticosDe, conAutomaticos } from "@/lib/superpoderes-automaticos";
import { useAction } from "@/lib/use-action";
import { t } from "@/lib/i18n";

type Respuesta = { error?: string; code?: string; fields?: Errores; lockVersion?: number; content?: Contenido };

function activos(estado: EstadoDelEditor): string {
  return JSON.stringify(
    Object.entries(estado.superpoderes)
      .filter(([, p]) => p.activo)
      .map(([id]) => id)
      .sort(),
  );
}

/**
 * Pestaña Superpoderes de la ficha del agente (HU-UX-09): lo que sabe hacer, de qué habilidad
 * viene cada superpoder y un interruptor por cada uno. El interruptor guarda el borrador al
 * momento (con las mismas reglas del editor por pasos); las frases se guardan con su botón.
 * Lo guardado no llega a los clientes hasta publicar: «Publicar cambios» lleva al paso Publicar.
 */
export function SuperpoderesDelAgente({
  agente,
  catalogo,
  minFrases,
  nombreDeHabilidad,
  requisitos = [],
  puedeEditar,
  cambiosSinPublicar,
  formas = null,
}: {
  agente: Pick<AgentDetail, "id" | "name" | "description" | "draft">;
  catalogo: Superpower[];
  minFrases: number;
  nombreDeHabilidad: Record<string, string>;
  requisitos?: Requirement[];
  puedeEditar: boolean;
  /** El borrador ya traía cambios sin publicar al abrir la ficha. */
  cambiosSinPublicar: boolean;
  /** Lo que el agente cobra hoy: de aquí salen los superpoderes de pago que se activan solos. */
  formas?: FormasDePago | null;
}) {
  const guardarAccion = useAction({ refresh: false });
  const [base, setBase] = useState<Contenido>(agente.draft.content);
  const [lock, setLock] = useState(agente.draft.lock_version);
  const [guardado, setGuardado] = useState(() => estadoDesdeBorrador(agente, agente.draft.content, catalogo));
  const [estado, setEstado] = useState<EstadoDelEditor>(guardado);
  const [errores, setErrores] = useState<Errores>({});
  const [sinPublicar, setSinPublicar] = useState(cambiosSinPublicar);

  const automaticos = useMemo(() => automaticosDe(catalogo, formas), [catalogo, formas]);
  const contenido = useMemo(
    () => contenidoDesdeEstado(base, conAutomaticos(estado, automaticos), catalogo),
    [base, estado, catalogo, automaticos],
  );
  const porPoder = useMemo(() => erroresPorSuperpoder(errores, contenido), [errores, contenido]);
  const pendiente = JSON.stringify(estado) !== JSON.stringify(guardado);

  async function guardar(nuevo: EstadoDelEditor) {
    const propios = erroresDelPaso("habilidades", conAutomaticos(nuevo, automaticos), catalogo, { minFrases });
    setErrores(propios);
    if (Object.keys(propios).length > 0) return;
    await guardarAccion.run(async () => {
      const res = await fetch(`/api/agent-editor/${agente.id}/draft`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: contenidoDesdeEstado(base, conAutomaticos(nuevo, automaticos), catalogo), lock_version: lock }),
      });
      const json = (await res.json().catch(() => ({}))) as Respuesta;
      if (!res.ok) {
        // Con errores por campo el cambio queda a la vista para corregirlo; si el servidor falló, vuelve a lo guardado.
        if (json.fields) setErrores(json.fields);
        else setEstado(guardado);
        const error =
          json.code === "stale_lock_version"
            ? t("Someone else saved this agent while you were editing it. Reload the page to see their changes.")
            : (json.error ?? t("Couldn't save the draft."));
        return { ok: false, status: res.status, error };
      }
      setLock(json.lockVersion ?? lock);
      if (json.content) setBase(json.content);
      setGuardado(nuevo);
      setSinPublicar(true);
      return { ok: true, success: t("Saved to the draft. Publish so your customers see it.") };
    });
  }

  function cambiar(cambio: Partial<EstadoDelEditor>) {
    const nuevo = { ...estado, ...cambio };
    setEstado(nuevo);
    // El interruptor guarda al momento; escribir frases no (se guardan con su botón).
    if (activos(nuevo) !== activos(estado)) void guardar(nuevo);
  }

  return (
    <section aria-labelledby="superpoderes-agente-titulo" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="superpoderes-agente-titulo" className="font-display text-sh-block text-headline">
          {t("What {name} can do", { name: agente.name })}
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          {puedeEditar && pendiente && (
            <Button variant="outline" onClick={() => void guardar(estado)} loading={guardarAccion.pending} disabled={guardarAccion.pending}>
              {t("Save phrases")}
            </Button>
          )}
          {puedeEditar && sinPublicar && !pendiente && (
            <Button asChild variant="accent">
              <Link href={`/agents/${agente.id}/customize?paso=publicar`}>{t("Publish changes")}</Link>
            </Button>
          )}
        </div>
      </div>
      {puedeEditar && sinPublicar && !pendiente && (
        <p role="status" className="text-sm text-body">
          {t("You have changes saved in the draft that your customers don't see yet.")}
        </p>
      )}
      {!puedeEditar && (
        <p className="text-sm text-text-soft">{t("Only people who can edit agents can change their superpowers.")}</p>
      )}
      <PasoSuperpoderes
        estado={estado}
        cambiar={cambiar}
        errores={errores}
        erroresPorPoder={porPoder}
        catalogo={catalogo}
        minFrases={minFrases}
        requisitos={requisitos}
        nombreDeHabilidad={(skill) => nombreDeHabilidad[skill] ?? habilidadLabel(skill)}
        interruptor
        soloLectura={!puedeEditar}
        automaticos={automaticos}
      />
    </section>
  );
}
