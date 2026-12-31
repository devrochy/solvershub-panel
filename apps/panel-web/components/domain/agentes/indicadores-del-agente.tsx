import { pct as signoPct } from "@/lib/i18n";
import { creditos } from "@/lib/consumo";
import { formatNumber, formatUsd } from "@/lib/format";
import { localeTag, t, tr } from "@/lib/i18n";

/** Un indicador: su valor, o por qué no hay (sin permiso no se muestra; sin datos, se dice). */
export type Indicador<T> = { valor: T } | { error: string } | null;

function porcentaje(n: number): string {
  return `${n.toLocaleString(localeTag(), { maximumFractionDigits: 1 })}${signoPct()}`;
}

/**
 * Indicadores de la cabecera de la ficha (HU-UX-09, AGT-03), en una frase: «48 conversaciones esta
 * semana · 95 % sin pasar a una persona · 3.200 créditos este mes». Un indicador `null` no se muestra
 * (sin permiso); uno que falla o no tiene muestra se omite de la frase sin tumbar los demás. Los
 * dólares van solo para el master.
 */
export function IndicadoresDelAgente({
  conversaciones,
  resueltas,
  creditosDelMes,
  costoUsd = null,
}: {
  conversaciones: Indicador<number>;
  resueltas: Indicador<{ porcentaje: number | null; turnos: number }>;
  /** Créditos del plan que usó este mes; `null` si el plan no los mide. */
  creditosDelMes: Indicador<number>;
  /** Solo para el master: costo de proveedor de los últimos 7 días. */
  costoUsd?: Indicador<number | null>;
}) {
  const partes: React.ReactNode[] = [];
  if (conversaciones && "valor" in conversaciones) {
    const n = conversaciones.valor;
    partes.push(
      <span key="conversaciones">
        <b className="font-semibold text-headline">{n === 1 ? t("{number} conversation", { number: formatNumber(n) }) : t("{number} conversations", { number: formatNumber(n) })}</b> {t("this week")}
      </span>,
    );
  }
  if (resueltas && "valor" in resueltas && resueltas.valor.porcentaje !== null) {
    partes.push(
      <span key="resueltas">
        {tr("<0>{porcentaje}</0> without handing off to a person", { porcentaje: porcentaje(resueltas.valor.porcentaje) }, [(dentro) => <b className="font-semibold text-headline">{dentro}</b>])}
      </span>,
    );
  }
  if (creditosDelMes && "valor" in creditosDelMes) {
    partes.push(
      <span key="creditos">
        {tr("<0>{creditos}</0> this month", { creditos: creditos(creditosDelMes.valor) }, [(dentro) => <b className="font-semibold text-headline">{dentro}</b>])}
      </span>,
    );
  }
  if (costoUsd && "valor" in costoUsd && costoUsd.valor !== null) {
    partes.push(<span key="costo">{t("{usd} in provider cost this week", { usd: formatUsd(costoUsd.valor, 2) })}</span>);
  }
  const algunoFallo = [conversaciones, resueltas, creditosDelMes].some((i) => i && "error" in i);
  if (partes.length === 0) {
    if (!algunoFallo) return null;
    return <p className="text-sm text-text-soft">{t("There are no figures for this week yet.")}</p>;
  }
  return (
    <p className="text-sm text-body tabular-nums">
      {partes.map((parte, i) => (
        <span key={i}>
          {i > 0 && <span aria-hidden> · </span>}
          {parte}
        </span>
      ))}
    </p>
  );
}
