/** Foto del producto por URL (HU-CRM-01): mismas reglas que la API (`ProductSave.image_url`). */
export const FOTO_URL_MAX = 2048;

/** `true` si la URL se puede guardar como foto: https, sin espacios y hasta 2048 caracteres. */
export function esFotoValida(url: string): boolean {
  const valor = url.trim();
  return (
    valor.length > "https://".length &&
    valor.length <= FOTO_URL_MAX &&
    valor.toLowerCase().startsWith("https://") &&
    !/\s/.test(valor)
  );
}

/** Lo que trae la API de la foto de un producto: la original y sus versiones livianas (HU-CRM-30). */
export type FotosDeProducto = {
  image_url?: string | null;
  image_url_mini?: string | null;
  image_url_grande?: string | null;
};

/** Foto de hasta 320 px, para listas. Una API sin versiones livianas solo trae la original. */
export const fotoMini = (p: FotosDeProducto) => p.image_url_mini || p.image_url;

/** Foto de hasta 1080 px, para la vitrina y la ficha. */
export const fotoGrande = (p: FotosDeProducto) => p.image_url_grande || p.image_url;
