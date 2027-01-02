/** Arma un dato de prueba con textos fuera de un `it`. El guardia de `setup.ts` solo protege los módulos de la interfaz. */
export function conTextos<T>(crear: () => T): T {
  const estado = (globalThis as unknown as { __shI18n: { importando: boolean } }).__shI18n;
  const antes = estado.importando;
  estado.importando = false;
  try {
    return crear();
  } finally {
    estado.importando = antes;
  }
}
