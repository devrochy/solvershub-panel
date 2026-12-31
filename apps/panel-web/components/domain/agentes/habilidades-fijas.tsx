import Link from "next/link";

import { ListaDeAcciones } from "@/components/domain/agentes/lista-de-acciones";
import { TarjetaDesplegable } from "@/components/domain/agentes/tarjeta-desplegable";
import type { AgentPosibles } from "@/lib/api/types";
import {
  accionesDeDatos,
  DESCRIPCION_DE_DATOS,
  DESCRIPCION_DE_ESPECIALIDAD,
  estadoDeAccion,
  estadosDelBorrador,
  TITULO_DE_DATOS,
} from "@/lib/habilidades-con-acciones";
import { rutaDePersonalizar } from "@/lib/rutas-de-agente";

const ENLACE = "self-start text-sm text-link underline underline-offset-2";

/**
 * Lo que el agente trae por su tipo (HU-AOS-95): la habilidad de especialidad y los datos del cliente, cada una con
 * sus acciones. En la ficha solo se leen; se ajustan en Personalizar.
 */
export function HabilidadesFijas({
  agenteId,
  posibles,
  contenido,
  porSuperpoder,
  puedeEditar,
}: {
  agenteId: string;
  posibles: AgentPosibles;
  /** El borrador del agente; sin él no se sabe qué está encendido. */
  contenido: Record<string, unknown> | null;
  porSuperpoder: string[];
  puedeEditar: boolean;
}) {
  const { specialty, customer_data: operaciones } = posibles;
  const enBorrador = estadosDelBorrador(contenido);
  const conEstado = (tools: string[]) => tools.map((tool) => ({ tool, estado: estadoDeAccion(tool, enBorrador, porSuperpoder) }));
  const deLaEspecialidad = new Set(specialty?.tools.map((t) => t.name));
  const deDatos = accionesDeDatos(Object.keys(enBorrador)).filter((t) => !deLaEspecialidad.has(t));
  if (!specialty && operaciones.length === 0 && deDatos.length === 0) return null;
  return (
    <ul aria-label="Habilidades de su tipo" className="flex flex-col gap-3">
      {specialty && (
        <TarjetaDesplegable titulo={specialty.name} descripcion={DESCRIPCION_DE_ESPECIALIDAD} etiqueta="Siempre activa">
          {contenido ? (
            <ListaDeAcciones titulo={`Acciones de ${specialty.name}`} acciones={conEstado(specialty.tools.map((t) => t.name))} />
          ) : (
            <p className="text-sm text-text-soft">No pudimos leer las acciones del agente. Recarga la página.</p>
          )}
          {puedeEditar && (
            <Link className={ENLACE} href={rutaDePersonalizar(agenteId, { paso: "habilidades" })}>
              Ajustar acciones
            </Link>
          )}
        </TarjetaDesplegable>
      )}
      {(operaciones.length > 0 || deDatos.length > 0) && (
        <TarjetaDesplegable titulo={TITULO_DE_DATOS} descripcion={DESCRIPCION_DE_DATOS} etiqueta="Siempre activa">
          {operaciones.length > 0 && (
            <dl className="flex flex-col gap-2 text-sm">
              {operaciones.map((o) => (
                <div key={o.id}>
                  <dt className="font-medium text-headline">{o.label}</dt>
                  <dd className="text-text-soft">Puede pedir: {o.fields.map((f) => f.label).join(", ")}</dd>
                </div>
              ))}
            </dl>
          )}
          <ListaDeAcciones titulo="Acciones de Datos del cliente" acciones={conEstado(deDatos)} />
          {puedeEditar && operaciones.length > 0 && (
            <Link className={ENLACE} href={rutaDePersonalizar(agenteId, { paso: "datos-cliente" })}>
              Elegir qué datos pide
            </Link>
          )}
        </TarjetaDesplegable>
      )}
    </ul>
  );
}
