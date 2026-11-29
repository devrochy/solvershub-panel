import { cn } from "@/lib/utils";
import { esNavidad } from "@/lib/navidad";

/**
 * Logo de SolversHub en la tinta del tema activo. Se pintan las dos variantes y
 * globals.css oculta la que no corresponde al `data-theme` de <html>, así el cambio
 * de tema no espera a ningún render.
 *
 * - `wordmark`: SOLVERSHUB en una línea (barra lateral).
 * - `logo`: isotipo simple + SOLVERSHUB (pantallas de acceso).
 * - `logo-vertical`: isotipo + SOLVERS / — HUB — (portada del acceso).
 * - `isotipo`: solo el símbolo, cuadrado (barra lateral plegada).
 * - `horizontal`: isotipo a la izquierda y wordmark de dos líneas (asistente de primer uso, a 240 px o más).
 * - `horizontal-simple`: igual, con el isotipo sin mini-iconos para anchos menores de 240 px (manual §4).
 *
 * En temporada navideña (`esNavidad()`: 1 dic – 6 ene) `logo-vertical`, `isotipo`, `horizontal` y `horizontal-simple`
 * salen de `/marca/navidad/` (gorro y luces sobre el diseño oficial; el isotipo, solo con gorro); el resto de piezas no cambia.
 */
export type PiezaDeMarca =
  | "wordmark"
  | "logo"
  | "logo-vertical"
  | "isotipo"
  | "horizontal"
  | "horizontal-simple";

const CON_VERSION_NAVIDENA: ReadonlySet<PiezaDeMarca> = new Set(["logo-vertical", "isotipo", "horizontal", "horizontal-simple"]);

export function Marca({
  pieza,
  sobreOscuro = false,
  className,
}: {
  pieza: PiezaDeMarca;
  /**
   * Para superficies que son oscuras en los dos temas (el escenario de la ruta de lanzamiento): solo la
   * tinta blanca, sin la clase que la oculta en el tema claro.
   */
  sobreOscuro?: boolean;
  className?: string;
}) {
  const base = CON_VERSION_NAVIDENA.has(pieza) && esNavidad() ? "/marca/navidad" : "/marca";
  if (sobreOscuro) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={`${base}/${pieza}-tema-oscuro.svg`} alt="SolversHub" className={className} />;
  }
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`${base}/${pieza}-tema-oscuro.svg`}
        alt="SolversHub"
        className={cn("marca-tema-oscuro", className)}
      />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`${base}/${pieza}-tema-claro.svg`}
        alt="SolversHub"
        className={cn("marca-tema-claro", className)}
      />
    </>
  );
}
