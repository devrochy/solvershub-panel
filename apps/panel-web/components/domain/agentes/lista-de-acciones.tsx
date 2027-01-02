import { nombreDeAccion } from "@/lib/grupos-de-acciones";
import { TEXTO_DE_ESTADO, type EstadoDeAccion } from "@/lib/habilidades-con-acciones";
import { t } from "@/lib/i18n";

/** Las acciones de una habilidad en solo lectura, con su estado en el agente. */
export function ListaDeAcciones({
  acciones,
  titulo = t("Actions"),
}: {
  acciones: { tool: string; estado: EstadoDeAccion }[];
  titulo?: string;
}) {
  if (acciones.length === 0) return null;
  return (
    <ul aria-label={titulo} className="flex flex-col divide-y divide-border-soft">
      {acciones.map(({ tool, estado }) => (
        <li key={tool} className="flex items-baseline justify-between gap-3 py-2 text-sm">
          <span className={estado === "encendida" || estado === "superpoder" ? "text-headline" : "text-text-soft"}>
            {nombreDeAccion(tool)}
          </span>
          <span className="shrink-0 text-xs text-text-soft">{TEXTO_DE_ESTADO[estado]}</span>
        </li>
      ))}
    </ul>
  );
}
