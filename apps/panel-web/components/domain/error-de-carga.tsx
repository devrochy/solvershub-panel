import { BotonReintentar, EstadoDeError } from "@/components/ui/estado-de-error";
import { t } from "@/lib/i18n";

/** Una pantalla que no cargó: la cabecera sigue en pie y se puede reintentar. */
export function ErrorDeCarga({
  titulo,
  detalle,
  descripcion,
}: {
  titulo: string;
  detalle?: string;
  /** Cuando se sabe la causa y no es la conexión: se dice en vez de «Revisa tu conexión». */
  descripcion?: string;
}) {
  return (
    <div className="rounded-lg border border-border-soft bg-surface">
      <EstadoDeError
        titulo={titulo}
        descripcion={descripcion ?? t("Check your connection and try again. If it keeps happening, let us know.")}
        detalle={detalle}
        accion={<BotonReintentar />}
      />
    </div>
  );
}
