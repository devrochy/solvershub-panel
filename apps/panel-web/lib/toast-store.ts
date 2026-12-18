/**
 * Store de toasts (HU-UI-02), sin React: puro y testeable.
 *
 * Éxito → `role="status"`, se cierra solo a los 5 s.
 * Error → `role="alert"`, se cierra solo a los 8 s.
 * Ambos pausan con hover o foco y retoman con el tiempo que les quedaba, para que la barra de
 * tiempo y el cierre real vayan juntos.
 *
 * Al cerrarse, un aviso pasa unos milisegundos «saliendo» (animación de salida) antes de
 * desaparecer. `getToasts()` es la lista lógica (sin los que salen); `getToastsVisibles()` es lo
 * que dibuja el `Toaster` (incluye los que salen, marcados con `saliendo`).
 */

export type ToastKind = "success" | "error";

/** Un enlace dentro del toast (p. ej. «Mejorar mi plan» con un 409 del plan, HU-BILL-27). */
export interface ToastEnlace {
  href: string;
  label: string;
}

export interface ToastItem {
  id: number;
  kind: ToastKind;
  message: string;
  enlace?: ToastEnlace;
}

/** Lo que dibuja el `Toaster`: el aviso más su duración y si ya está saliendo. */
export interface ToastVisible extends ToastItem {
  /** Duración total del cierre automático, para la barra de tiempo. */
  duracionMs: number;
  saliendo: boolean;
}

export const DURACION_MS: Record<ToastKind, number> = { success: 5000, error: 8000 };

/** Lo que dura la animación de salida antes de quitar el nodo. */
export const SALIDA_MS = 260;

interface Estado {
  item: ToastItem;
  duracionMs: number;
  saliendo: boolean;
  /** Tiempo que le falta al cierre automático (se actualiza al pausar). */
  restanteMs: number;
  /** Momento en que arrancó el tramo actual del timer; `null` si está en pausa. */
  desde: number | null;
}

let estados: Estado[] = [];
let nextId = 1;
const listeners = new Set<() => void>();
const timers = new Map<number, ReturnType<typeof setTimeout>>();
const salidas = new Map<number, ReturnType<typeof setTimeout>>();

// Instantáneas cacheadas: `useSyncExternalStore` exige la misma referencia mientras no cambie nada.
let logicos: readonly ToastItem[] = [];
let visibles: readonly ToastVisible[] = [];

function emit(): void {
  logicos = estados.filter((e) => !e.saliendo).map((e) => e.item);
  visibles = estados.map((e) => ({ ...e.item, duracionMs: e.duracionMs, saliendo: e.saliendo }));
  for (const listener of listeners) listener();
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Avisos vigentes (los que ya están saliendo no cuentan). */
export function getToasts(): readonly ToastItem[] {
  return logicos;
}

/** Avisos a dibujar, incluidos los que están en su animación de salida. */
export function getToastsVisibles(): readonly ToastVisible[] {
  return visibles;
}

function limpiarTimer(id: number): void {
  const timer = timers.get(id);
  if (timer) clearTimeout(timer);
  timers.delete(id);
}

/** Cierra el aviso: lo marca como saliendo y lo quita del todo al terminar la animación. */
export function dismiss(id: number): void {
  const estado = estados.find((e) => e.item.id === id);
  if (!estado || estado.saliendo) return;
  limpiarTimer(id);
  estado.saliendo = true;
  estado.desde = null;
  salidas.set(
    id,
    setTimeout(() => {
      salidas.delete(id);
      estados = estados.filter((e) => e.item.id !== id);
      emit();
    }, SALIDA_MS),
  );
  estados = [...estados];
  emit();
}

function arrancar(estado: Estado): void {
  const id = estado.item.id;
  estado.desde = Date.now();
  timers.set(
    id,
    setTimeout(() => dismiss(id), estado.restanteMs),
  );
}

export function pauseAutoDismiss(id: number): void {
  const estado = estados.find((e) => e.item.id === id);
  if (!estado || estado.saliendo || estado.desde === null) return;
  limpiarTimer(id);
  estado.restanteMs = Math.max(0, estado.restanteMs - (Date.now() - estado.desde));
  estado.desde = null;
}

/** Retoma el cierre automático con el tiempo que le quedaba al pausar. */
export function resumeAutoDismiss(id: number): void {
  const estado = estados.find((e) => e.item.id === id);
  if (!estado || estado.saliendo || estado.desde !== null) return;
  arrancar(estado);
}

export function push(kind: ToastKind, message: string, enlace?: ToastEnlace): number {
  const id = nextId++;
  const duracionMs = DURACION_MS[kind];
  const estado: Estado = {
    item: { id, kind, message, ...(enlace ? { enlace } : {}) },
    duracionMs,
    saliendo: false,
    restanteMs: duracionMs,
    desde: null,
  };
  estados = [...estados, estado];
  arrancar(estado);
  emit();
  return id;
}

export const toast = {
  success(message: string): number {
    return push("success", message);
  },
  error(message: string, enlace?: ToastEnlace): number {
    return push("error", message, enlace);
  },
};

/** Solo para tests: deja el store vacío y sin timers. */
export function resetToasts(): void {
  for (const timer of timers.values()) clearTimeout(timer);
  for (const timer of salidas.values()) clearTimeout(timer);
  timers.clear();
  salidas.clear();
  estados = [];
  nextId = 1;
  emit();
}
