/** Palabras que los ids del sistema escriben sin tilde (`crear_cotizacion`, `porteria_24h`). */
const TILDES: Record<string, string> = {
  balcon: "balcón",
  cotizacion: "cotización",
  direccion: "dirección",
  devolucion: "devolución",
  facturacion: "facturación",
  gestion: "gestión",
  informacion: "información",
  inscripcion: "inscripción",
  jardin: "jardín",
  negociacion: "negociación",
  porteria: "portería",
  suscripcion: "suscripción",
  ubicacion: "ubicación",
  verificacion: "verificación",
};

export function conTildes(texto: string): string {
  return texto.replaceAll(/[a-z]+/gi, (palabra) => {
    const con = Object.hasOwn(TILDES, palabra.toLowerCase()) ? TILDES[palabra.toLowerCase()] : undefined;
    if (!con) return palabra;
    return palabra[0] === palabra[0].toUpperCase() ? con.charAt(0).toUpperCase() + con.slice(1) : con;
  });
}
