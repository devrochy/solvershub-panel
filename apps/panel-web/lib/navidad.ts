/**
 * Temporada navideña de la marca: del 1 de diciembre al 6 de enero, hora de Bogotá (la misma en servidor y
 * navegador, así no hay desajuste de hidratación en los bordes de la ventana).
 *
 * `NEXT_PUBLIC_XMAS_DOODLE=on|off` fuerza el resultado (para probar en test); sin valor, manda la fecha.
 * Solo cambian el logo (vertical y horizontal) y el favicon: el logo neutro sigue siendo el de facturas,
 * contratos y documentos legales. Ver `brand/navidad-2026/README.md`.
 */
export type ModoNavidad = "on" | "off" | "auto";

export function modoNavidadDelEntorno(): ModoNavidad {
  const v = process.env.NEXT_PUBLIC_XMAS_DOODLE;
  return v === "on" || v === "off" ? v : "auto";
}

export function esNavidad(ahora: Date = new Date(), modo: ModoNavidad = modoNavidadDelEntorno()): boolean {
  if (modo === "on") return true;
  if (modo === "off") return false;
  const partes = new Intl.DateTimeFormat("en-US", { timeZone: "America/Bogota", month: "numeric", day: "numeric" }).formatToParts(ahora);
  const mes = Number(partes.find((p) => p.type === "month")?.value);
  const dia = Number(partes.find((p) => p.type === "day")?.value);
  return mes === 12 || (mes === 1 && dia <= 6);
}
