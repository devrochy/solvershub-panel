import { BotonReintentar, EstadoDeError } from "@/components/ui/estado-de-error";
import { t } from "@/lib/i18n";

/** Una pantalla que no cargó: la cabecera sigue en pie y se puede reintentar. */
export function ErrorDeCarga({ titulo, detalle }: { titulo: string; detalle?: string }) {
  return (
    <div className="rounded-lg border border-border-soft bg-surface">
      <EstadoDeError
        titulo={titulo}
        descripcion={t("Check your connection and try again. If it keeps happening, let us know.")}
        detalle={detalle}
        accion={<BotonReintentar />}
      />
    </div>
  );
}
