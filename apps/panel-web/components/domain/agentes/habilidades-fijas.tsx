import Link from "next/link";

import { ListaDeAcciones } from "@/components/domain/agentes/lista-de-acciones";
import { TarjetaDesplegable } from "@/components/domain/agentes/tarjeta-desplegable";
import type { AgentPosibles } from "@/lib/api/types";
import {
  accionesDeDatos,
  estadoDeAccion,
  estadosDelBorrador,
  TEXTOS,
} from "@/lib/habilidades-con-acciones";
import { t } from "@/lib/i18n";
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
  const deLaEspecialidad = new Set(specialty?.tools.map((a) => a.name));
  const deDatos = accionesDeDatos(Object.keys(enBorrador)).filter((a) => !deLaEspecialidad.has(a));
  if (!specialty && operaciones.length === 0 && deDatos.length === 0) return null;
  return (
    <ul aria-label={t("Skills for its type")} className="flex flex-col gap-3">
      {specialty && (
        <TarjetaDesplegable titulo={specialty.name} descripcion={TEXTOS.descripcionDeEspecialidad} etiqueta={t("Always active")}>
          {contenido ? (
            <ListaDeAcciones titulo={t("Actions: {habilidad}", { habilidad: specialty.name })} acciones={conEstado(specialty.tools.map((a) => a.name))} />
          ) : (
            <p className="text-sm text-text-soft">{t("We couldn't read the agent's actions. Reload the page.")}</p>
          )}
          {puedeEditar && (
            <Link className={ENLACE} href={rutaDePersonalizar(agenteId, { paso: "habilidades" })}>{t("Adjust actions")}</Link>
          )}
        </TarjetaDesplegable>
      )}
      {(operaciones.length > 0 || deDatos.length > 0) && (
        <TarjetaDesplegable titulo={TEXTOS.tituloDeDatos} descripcion={TEXTOS.descripcionDeDatos} etiqueta={t("Always active")}>
          {operaciones.length > 0 && (
            <dl className="flex flex-col gap-2 text-sm">
              {operaciones.map((o) => (
                <div key={o.id}>
                  <dt className="font-medium text-headline">{o.label}</dt>
                  <dd className="text-text-soft">{t("Can ask for: {datos}", { datos: o.fields.map((f) => f.label).join(", ") })}</dd>
                </div>
              ))}
            </dl>
          )}
          <ListaDeAcciones titulo={t("Actions: {habilidad}", { habilidad: TEXTOS.tituloDeDatos })} acciones={conEstado(deDatos)} />
          {puedeEditar && operaciones.length > 0 && (
            <Link className={ENLACE} href={rutaDePersonalizar(agenteId, { paso: "datos-cliente" })}>{t("Choose which details it asks for")}</Link>
          )}
        </TarjetaDesplegable>
      )}
    </ul>
  );
}
